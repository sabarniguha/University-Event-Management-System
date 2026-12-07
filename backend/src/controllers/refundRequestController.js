const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const razorpay = require('../utils/razorpay');
const { parseId } = require('../utils/validators');
const { loadManagedEvent } = require('../utils/access');
const { notify, notifyAdmins } = require('../utils/notify');
const { emailUsers } = require('../utils/emailUsers');
const { audit } = require('../utils/audit');
const { promoteWaitlist } = require('../utils/waitlist');
const R = require('../utils/refundRequests');
const { openRefund } = require('../utils/refundHold');

const clean = (s) => String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim();
const createSchema = z.object({ paymentId: z.number().int().positive(), reason: z.string().trim().min(5, 'Please tell us why (at least 5 characters)').max(500) });
const decideSchema = z.object({ decision: z.enum(['APPROVE', 'DECLINE']), note: z.string().trim().max(500).optional() });
const include = { payment: { select: { amount: true, status: true } }, event: { select: { id: true, title: true } } };

// GET /api/refund-requests/mine  (students)
// requests: what I asked for; eligible: my paid, refundable-on-request payments that have no open request.
const mine = asyncHandler(async (req, res) => {
  const now = new Date();
  const [requests, payments] = await Promise.all([
    prisma.refundRequest.findMany({ where: { userId: req.user.id }, include, orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.payment.findMany({ where: { userId: req.user.id, status: 'PAID', event: { allowRefundRequests: true, endsAt: { gt: now } } }, include: { event: { select: { id: true, title: true, startsAt: true } } }, orderBy: { createdAt: 'desc' }, take: 50 }),
  ]);
  const open = new Set(requests.filter((r) => r.status === 'PENDING' || r.status === 'APPROVED').map((r) => r.paymentId));
  const eligible = payments.filter((p) => !open.has(p.id)).map((p) => ({ paymentId: p.id, amount: p.amount / 100, event: { id: p.event.id, title: p.event.title, startsAt: p.event.startsAt } }));
  res.json({ requests: requests.map(R.forStudent), eligible });
});

// POST /api/refund-requests  (students)
const create = asyncHandler(async (req, res) => {
  const b = createSchema.parse(req.body);
  const payment = await prisma.payment.findUnique({ where: { id: b.paymentId }, include: { event: true } });
  if (!payment || payment.userId !== req.user.id) throw new HttpError(404, 'Payment not found');
  if (payment.status !== 'PAID') throw new HttpError(409, 'Only a completed payment can be refunded');
  if (!payment.event.allowRefundRequests) throw new HttpError(403, 'This event does not take refund requests');
  if (!R.canRequest(payment, payment.event)) throw new HttpError(409, 'This event has already ended');
  const open = await prisma.refundRequest.findFirst({ where: { paymentId: payment.id, status: { in: ['PENDING', 'APPROVED'] } }, select: { id: true } });
  if (open) throw new HttpError(409, 'You already have a refund request for this payment');
  const row = await prisma.refundRequest.create({ data: { paymentId: payment.id, userId: req.user.id, eventId: payment.eventId, reason: clean(b.reason) }, include });
  try {
    await notify(prisma, [payment.event.organizerId], { title: 'Refund request', message: `${req.user.name} asked for a refund for "${payment.event.title}".`, link: '/organizer/refund-requests', type: 'PAYMENT', refKey: `refundreq:${row.id}:new` });
  } catch (e) { /* the request is saved even if the alert fails */ }
  try {
    await notifyAdmins(prisma, { title: 'Refund request', message: `${req.user.name} asked for a refund for "${payment.event.title}" (₹${payment.amount / 100}).`, link: '/admin/refund-requests', type: 'PAYMENT', refKey: `refundreq:${row.id}:newadmin` });
  } catch (e) { /* ignore */ }
  res.status(201).json({ request: R.forStudent(row) });
});

// GET /api/refund-requests?status=PENDING  (organisers: their events and ones they co-organise; admins: all)
const list = asyncHandler(async (req, res) => {
  const status = R.STATUSES.includes(req.query.status) ? req.query.status : undefined;
  const u = req.user;
  const scope = u.role === 'ADMIN' ? {} : { event: { OR: [{ organizerId: u.id }, { coOrganizers: { some: { userId: u.id } } }] } };
  const [rows, grouped] = await Promise.all([
    prisma.refundRequest.findMany({ where: { ...scope, ...(status ? { status } : {}) }, include: { ...include, user: { select: { name: true, email: true, studentId: true } } }, orderBy: { createdAt: 'desc' }, take: 300 }),
    prisma.refundRequest.groupBy({ by: ['status'], where: scope, _count: { _all: true } }),
  ]);
  const counts = Object.fromEntries(R.STATUSES.map((s) => [s, 0]));
  grouped.forEach((g) => { counts[g.status] = g._count._all; });
  res.json({ requests: rows.map(R.forManager), counts, isAdmin: u.role === 'ADMIN' });
});

// PATCH /api/refund-requests/:id  (organiser of the event, co-organiser or admin)
// Declining just tells the student. Approving cancels the seat (when the event has not started), then
//  - an admin's approval sends the refund through Razorpay at once;
//  - an organiser's approval flags the payment "needs refund" and tells the admins, who send the money.
const decide = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'request id');
  const b = decideSchema.parse(req.body);
  const rr = await prisma.refundRequest.findUnique({ where: { id }, include: { payment: true, event: true } });
  if (!rr) throw new HttpError(404, 'Request not found');
  await loadManagedEvent(rr.eventId, req.user);
  if (rr.status !== 'PENDING') throw new HttpError(409, 'This request has already been decided');
  const note = clean(b.note) || null;
  const title = rr.event.title;

  if (b.decision === 'DECLINE') {
    const done = await prisma.refundRequest.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'DECLINED', decidedById: req.user.id, decisionNote: note, decidedAt: new Date() } });
    if (done.count === 0) throw new HttpError(409, 'This request has already been decided');
    await audit(req, 'refund_request.decline', 'RefundRequest', id);
    await notify(prisma, [rr.userId], { title: 'Refund request declined', message: `Your refund request for "${title}" was declined.${note ? ' ' + note : ''}`, link: '/student/payments', type: 'PAYMENT', refKey: `refundreq:${id}:declined` });
    return res.json({ status: 'DECLINED', refund: 'NONE' });
  }

  // Approve: claim the payment first so it can never be refunded twice.
  const claimed = await prisma.payment.updateMany({ where: { id: rr.paymentId, status: 'PAID' }, data: { status: 'NEEDS_REFUND' } });
  if (claimed.count === 0) throw new HttpError(409, 'This payment is no longer refundable (already refunded or being refunded)');
  await prisma.refundRequest.update({ where: { id }, data: { status: 'APPROVED', decidedById: req.user.id, decisionNote: note, decidedAt: new Date() } });
  await audit(req, 'refund_request.approve', 'RefundRequest', id);

  // Give the seat back (only before the event starts, so attendance records are never disturbed).
  try {
    const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId: rr.eventId, userId: rr.userId } } });
    // Only the seat this payment bought: refunding an older, extra payment must not cancel a seat held through a newer one.
    if (reg && reg.status === 'REGISTERED' && rr.payment.registrationId === reg.id && new Date(rr.event.startsAt) > new Date()) {
      await prisma.$transaction(async (tx) => {
        await tx.registration.update({ where: { id: reg.id }, data: { status: 'CANCELLED' } });
        await tx.attendance.deleteMany({ where: { registrationId: reg.id } });
        await promoteWaitlist(tx, rr.eventId);
      }, { isolationLevel: 'Serializable' });
    }
  } catch (e) { console.error('[refund-request] could not release the seat:', e.message); }

  let refund = 'PENDING';
  if (req.user.role === 'ADMIN' && rr.payment.paymentId) {
    try {
      await razorpay.refund(rr.payment.paymentId);
      await prisma.payment.update({ where: { id: rr.paymentId }, data: { status: 'REFUNDED' } });
      refund = 'REFUNDED';
    } catch (e) { console.error('[refund-request] refund failed:', e.message); }
  }
  const amount = rr.payment.amount / 100;
  if (refund === 'REFUNDED') {
    await notify(prisma, [rr.userId], { title: 'Refund approved', message: `Your refund of ₹${amount} for "${title}" is on its way. It reaches your account in a few working days.`, link: '/student/payments', type: 'PAYMENT', refKey: `refundreq:${id}:refunded` });
    emailUsers(rr.userId, { subject: 'Your refund was approved', text: `Your refund request for "${title}" was approved and ₹${amount} is being refunded. It reaches your account in a few working days.` });
  } else {
    await notify(prisma, [rr.userId], { title: 'Refund approved', message: `Your refund request for "${title}" was approved. The admin will send ₹${amount} shortly.`, link: '/student/payments', type: 'PAYMENT', refKey: `refundreq:${id}:approved` });
    if (req.user.role !== 'ADMIN') {
      try { await notifyAdmins(prisma, { title: 'Refund approved, money to send', message: `A refund of ₹${amount} for "${title}" was approved. Send it from the Payments page (Needs refund).`, link: '/admin/payments', type: 'PAYMENT', refKey: `refundreq:${id}:admin` }); } catch (e) { /* ignore */ }
    }
  }
  res.json({ status: 'APPROVED', refund });
});

// GET /api/refund-requests/event/:eventId  (students) - is a refund request open for this event? (hides the pay and register buttons)
const hold = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const open = await openRefund(req.user.id, eventId);
  res.json({ blocked: Boolean(open), status: open ? open.status : null });
});

module.exports = { mine, create, list, decide, hold };
