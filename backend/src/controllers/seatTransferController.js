const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const { newTicketCode } = require('../utils/ticket');
const { notify } = require('../utils/notify');
const { audit } = require('../utils/audit');
const { openRefund } = require('../utils/refundHold');
const S = require('../utils/seatTransfers');

const offerSchema = z.object({
  registrationId: z.number().int().positive(),
  email: z.string().trim().toLowerCase().email('Enter your friend\'s email'),
  note: z.string().trim().max(200).optional().or(z.literal('')),
});
const respondSchema = z.object({ action: z.enum(['accept', 'decline']) });

const include = {
  event: { select: { id: true, title: true, startsAt: true, venue: true, fee: true } },
  from: { select: { name: true, email: true } },
  to: { select: { name: true, email: true } },
};

// GET /api/seat-transfers/mine -> { incoming: [...waiting for me], outgoing: [...mine, recent] }
const mine = asyncHandler(async (req, res) => {
  const me = req.user.id;
  const rows = await prisma.seatTransfer.findMany({
    where: { OR: [{ toUserId: me }, { fromUserId: me }], createdAt: { gt: new Date(Date.now() - 30 * 24 * 3600 * 1000) } },
    include, orderBy: { createdAt: 'desc' }, take: 60,
  });
  const all = rows.map((t) => S.shape(t, me));
  res.json({
    incoming: all.filter((t) => t.direction === 'IN' && t.status === 'PENDING'),
    outgoing: all.filter((t) => t.direction === 'OUT'),
  });
});

// POST /api/seat-transfers  { registrationId, email, note }  (students) - offer my confirmed seat to a friend.
const offer = asyncHandler(async (req, res) => {
  const b = offerSchema.parse(req.body);
  const reg = await prisma.registration.findUnique({ where: { id: b.registrationId }, include: { event: true } });
  if (!reg || reg.userId !== req.user.id) throw new HttpError(404, 'Registration not found');
  const p = S.seatProblem(reg, reg.event);
  if (p) throw new HttpError(409, p);
  if (await openRefund(req.user.id, reg.eventId)) throw new HttpError(409, 'You asked for a refund for this event. Wait for that to be decided first.');
  const waiting = await prisma.seatTransfer.findFirst({ where: { registrationId: reg.id, status: 'PENDING' } });
  if (waiting) throw new HttpError(409, 'You already offered this seat. Cancel that offer first to send a new one.');

  const to = await prisma.user.findUnique({ where: { email: b.email }, select: { id: true, name: true, email: true, role: true, isActive: true, department: true } });
  const existing = to ? await prisma.registration.findUnique({ where: { eventId_userId: { eventId: reg.eventId, userId: to.id } } }) : null;
  const rp = S.receiverProblem(to, reg.event, existing, req.user.id);
  if (rp) throw new HttpError(to ? 409 : 404, rp);

  const transfer = await prisma.seatTransfer.create({ data: { registrationId: reg.id, eventId: reg.eventId, fromUserId: req.user.id, toUserId: to.id, note: b.note || null }, include });
  await notify(prisma, [to.id], {
    title: 'A friend offered you a seat',
    message: `${req.user.name} wants to hand you their seat for "${reg.event.title}". Open My Registrations to accept or decline.`,
    link: '/student/registrations', type: 'REGISTRATION', refKey: `seattransfer:${transfer.id}:offer`,
  });
  await audit(req, 'seat_transfer.offer', 'SeatTransfer', transfer.id, { eventId: reg.eventId });
  res.status(201).json({ transfer: S.shape(transfer, req.user.id) });
});

// PATCH /api/seat-transfers/:id  { action: 'accept' | 'decline' }  (the student it was offered to)
const respond = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'transfer id');
  const { action } = respondSchema.parse(req.body);
  const t = await prisma.seatTransfer.findUnique({ where: { id }, include: { event: true, from: { select: { name: true } }, to: { select: { name: true, department: true, role: true, isActive: true, id: true } } } });
  if (!t || t.toUserId !== req.user.id) throw new HttpError(404, 'Offer not found');
  if (t.status !== 'PENDING') throw new HttpError(409, 'This offer has already been answered or withdrawn');

  if (action === 'decline') {
    const done = await prisma.seatTransfer.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'DECLINED', respondedAt: new Date() } });
    if (done.count === 0) throw new HttpError(409, 'This offer has already been answered or withdrawn');
    await notify(prisma, [t.fromUserId], { title: 'Seat offer declined', message: `${req.user.name} declined your seat for "${t.event.title}". It is still yours.`, link: '/student/registrations', type: 'REGISTRATION', refKey: `seattransfer:${id}:declined` });
    return res.json({ status: 'DECLINED' });
  }

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.seatTransfer.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'ACCEPTED', respondedAt: new Date() } });
    if (claimed.count === 0) throw new HttpError(409, 'This offer has already been answered or withdrawn');
    const reg = await tx.registration.findUnique({ where: { id: t.registrationId }, include: { event: true } });
    if (!reg || reg.userId !== t.fromUserId) throw new HttpError(409, 'This seat is no longer available');
    const p = S.seatProblem(reg, reg.event);
    if (p) throw new HttpError(409, p);
    if (await openRefund(t.fromUserId, reg.eventId)) throw new HttpError(409, 'The seat holder asked for a refund, so it can not be handed over.');
    const existing = await tx.registration.findUnique({ where: { eventId_userId: { eventId: reg.eventId, userId: req.user.id } } });
    const rp = S.receiverProblem({ ...t.to, id: req.user.id }, reg.event, existing, t.fromUserId);
    if (rp) throw new HttpError(409, rp);
    // A cancelled earlier registration of mine would clash with the seat moving in: drop it.
    if (existing) await tx.registration.delete({ where: { id: existing.id } });
    // New owner, fresh ticket: the old QR code stops working. Paid payments follow the seat.
    await tx.registration.update({ where: { id: reg.id }, data: { userId: req.user.id, ticketCode: newTicketCode() } });
    await tx.attendance.deleteMany({ where: { registrationId: reg.id } });
    await tx.payment.updateMany({ where: { registrationId: reg.id, status: 'PAID' }, data: { userId: req.user.id } });
    await tx.seatTransfer.updateMany({ where: { registrationId: reg.id, status: 'PENDING', id: { not: id } }, data: { status: 'CANCELLED', respondedAt: new Date() } });
    await notify(tx, [t.fromUserId], { title: 'Seat handed over', message: `${req.user.name} accepted your seat for "${t.event.title}". Your ticket for it is no longer valid.`, link: '/student/registrations', type: 'REGISTRATION', refKey: `seattransfer:${id}:accepted` });
    await notify(tx, [req.user.id], { title: 'Seat is yours', message: `You now have a seat for "${t.event.title}". Your QR ticket is ready.`, link: '/student/tickets', type: 'REGISTRATION', refKey: `seattransfer:${id}:received` });
  }, { isolationLevel: 'Serializable' });
  await audit(req, 'seat_transfer.accept', 'SeatTransfer', id, { eventId: t.eventId });
  res.json({ status: 'ACCEPTED' });
});

// DELETE /api/seat-transfers/:id  (the student who offered it) - take the offer back.
const withdraw = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'transfer id');
  const t = await prisma.seatTransfer.findUnique({ where: { id }, select: { id: true, fromUserId: true } });
  if (!t || t.fromUserId !== req.user.id) throw new HttpError(404, 'Offer not found');
  const done = await prisma.seatTransfer.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'CANCELLED', respondedAt: new Date() } });
  if (done.count === 0) throw new HttpError(409, 'This offer has already been answered or withdrawn');
  res.json({ status: 'CANCELLED' });
});

module.exports = { mine, offer, respond, withdraw };
