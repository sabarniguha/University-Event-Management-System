const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { loadManagedEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { notify, notifyAdmins } = require('../utils/notify');
const { audit } = require('../utils/audit');
const E = require('../utils/equipment');

const LIVE = { notIn: ['CANCELLED', 'REJECTED'] };

// Approved quantity of one item already promised to OTHER events that overlap this slot.
async function approvedOverlap(db, equipmentId, event, exceptBookingId) {
  const rows = await db.equipmentBooking.findMany({
    where: { equipmentId, status: 'APPROVED', ...(exceptBookingId ? { id: { not: exceptBookingId } } : {}), eventId: { not: event.id }, event: { startsAt: { lt: event.endsAt }, endsAt: { gt: event.startsAt }, status: LIVE } },
    select: { qty: true },
  });
  return rows.reduce((s, r) => s + r.qty, 0);
}

const shapeBooking = (b) => ({ id: b.id, qty: b.qty, status: b.status, note: b.note, adminNote: b.adminNote, createdAt: b.createdAt, decidedAt: b.decidedAt });

// ---- catalogue (admin) ----

// GET /api/equipment -> the catalogue (inactive items only for admins)
const catalogue = asyncHandler(async (req, res) => {
  const rows = await prisma.equipment.findMany({ where: req.user.role === 'ADMIN' ? {} : { active: true }, orderBy: { name: 'asc' }, take: 200 });
  res.json({ items: rows.map((r) => ({ id: r.id, name: r.name, description: r.description, total: r.total, active: r.active })) });
});

// POST /api/equipment (admin)
const create = asyncHandler(async (req, res) => {
  const p = E.parseItem(req.body);
  if (p.error) throw new HttpError(400, p.error);
  const row = await prisma.equipment.create({ data: p.data });
  await audit(req, 'equipment.create', 'Equipment', row.id);
  res.status(201).json({ item: { id: row.id, name: row.name, description: row.description, total: row.total, active: row.active } });
});

// PATCH /api/equipment/:id (admin) { name, description, total, active }
const update = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'item id');
  const cur = await prisma.equipment.findUnique({ where: { id } });
  if (!cur) throw new HttpError(404, 'Item not found');
  const p = E.parseItem({ name: cur.name, description: cur.description, total: cur.total, ...req.body });
  if (p.error) throw new HttpError(400, p.error);
  const active = typeof (req.body || {}).active === 'boolean' ? req.body.active : cur.active;
  await prisma.equipment.update({ where: { id }, data: { ...p.data, active } });
  res.json({ updated: true });
});

// ---- organiser ----

// GET /api/equipment/event/:eventId -> every active item with how many are free for this event's slot, and my request
const forEvent = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  const [items, mine] = await Promise.all([
    prisma.equipment.findMany({ where: { active: true }, orderBy: { name: 'asc' }, take: 200 }),
    prisma.equipmentBooking.findMany({ where: { eventId } }),
  ]);
  const out = [];
  for (const it of items) {
    // eslint-disable-next-line no-await-in-loop
    const taken = await approvedOverlap(prisma, it.id, event);
    const b = mine.find((x) => x.equipmentId === it.id);
    out.push({ id: it.id, name: it.name, description: it.description, total: it.total, free: E.freeCount(it.total, taken), booking: b ? shapeBooking(b) : null });
  }
  res.json({ event: { id: event.id, title: event.title, startsAt: event.startsAt, endsAt: event.endsAt }, items: out });
});

const reqBody = z.object({ equipmentId: z.number().int().positive(), qty: z.number().int().min(1).max(10000), note: z.string().trim().max(200).optional().or(z.literal('')) });

// POST /api/equipment/event/:eventId { equipmentId, qty, note }
const request = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  const b = reqBody.parse(req.body);
  const equipment = await prisma.equipment.findUnique({ where: { id: b.equipmentId } });
  const p = E.requestProblem({ equipment, qty: b.qty, event });
  if (p) throw new HttpError(400, p);
  const had = await prisma.equipmentBooking.findUnique({ where: { eventId_equipmentId: { eventId, equipmentId: b.equipmentId } } });
  if (had && ['PENDING', 'APPROVED'].includes(had.status)) throw new HttpError(409, 'You already requested this item. Cancel that request first to change it.');
  const data = { qty: b.qty, status: 'PENDING', requestedById: req.user.id, note: E.clean(b.note, 200) || null, adminNote: null, decidedById: null, decidedAt: null };
  const row = had ? await prisma.equipmentBooking.update({ where: { id: had.id }, data }) : await prisma.equipmentBooking.create({ data: { eventId, equipmentId: b.equipmentId, ...data } });
  await notifyAdmins(prisma, { title: 'Equipment requested', message: `${req.user.name} asked for ${b.qty} x ${equipment.name} for "${event.title}".`, link: '/admin/equipment', type: 'GENERAL', refKey: `equip:${row.id}:${Date.now()}` });
  res.status(201).json({ booking: shapeBooking(row) });
});

// DELETE /api/equipment/bookings/:id (the event's organisers) - withdraw a request or give approved items back
const cancel = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'booking id');
  const bk = await prisma.equipmentBooking.findUnique({ where: { id } });
  if (!bk) throw new HttpError(404, 'Request not found');
  await loadManagedEvent(bk.eventId, req.user);
  if (!['PENDING', 'APPROVED'].includes(bk.status)) throw new HttpError(409, 'Nothing to cancel.');
  await prisma.equipmentBooking.update({ where: { id }, data: { status: 'CANCELLED', decidedAt: new Date() } });
  res.json({ status: 'CANCELLED' });
});

// ---- admin ----

// GET /api/equipment/requests?status=PENDING (admin)
const requests = asyncHandler(async (req, res) => {
  const status = ['PENDING', 'APPROVED', 'DECLINED'].includes(req.query.status) ? req.query.status : 'PENDING';
  const rows = await prisma.equipmentBooking.findMany({ where: { status }, include: { equipment: true, event: { select: { id: true, title: true, startsAt: true, endsAt: true, status: true, organizer: { select: { name: true } } } } }, orderBy: status === 'PENDING' ? { createdAt: 'asc' } : { decidedAt: 'desc' }, take: 100 });
  const out = [];
  for (const r of rows) {
    // eslint-disable-next-line no-await-in-loop
    const taken = await approvedOverlap(prisma, r.equipmentId, r.event, r.id);
    out.push({ ...shapeBooking(r), equipment: { id: r.equipment.id, name: r.equipment.name, total: r.equipment.total }, free: E.freeCount(r.equipment.total, taken), event: { id: r.event.id, title: r.event.title, startsAt: r.event.startsAt, endsAt: r.event.endsAt, organizer: r.event.organizer ? r.event.organizer.name : '' } });
  }
  res.json({ requests: out });
});

const decideBody = z.object({ action: z.enum(['approve', 'decline']), adminNote: z.string().trim().max(200).optional().or(z.literal('')) });

// PATCH /api/equipment/bookings/:id/decide { action, adminNote } (admin)
const decide = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'booking id');
  const b = decideBody.parse(req.body);
  const bk = await prisma.equipmentBooking.findUnique({ where: { id }, include: { equipment: true, event: true } });
  if (!bk) throw new HttpError(404, 'Request not found');
  if (bk.status !== 'PENDING') throw new HttpError(409, 'This request was already answered or withdrawn.');
  await prisma.$transaction(async (tx) => {
    if (b.action === 'approve') {
      const taken = await approvedOverlap(tx, bk.equipmentId, bk.event, bk.id);
      if (bk.qty > E.freeCount(bk.equipment.total, taken)) throw new HttpError(409, `Only ${E.freeCount(bk.equipment.total, taken)} ${bk.equipment.name} are free at that time.`);
    }
    const done = await tx.equipmentBooking.updateMany({ where: { id, status: 'PENDING' }, data: { status: b.action === 'approve' ? 'APPROVED' : 'DECLINED', adminNote: E.clean(b.adminNote, 200) || null, decidedById: req.user.id, decidedAt: new Date() } });
    if (done.count === 0) throw new HttpError(409, 'This request was already answered or withdrawn.');
  }, { isolationLevel: 'Serializable' });
  if (bk.requestedById) {
    await notify(prisma, [bk.requestedById], { title: b.action === 'approve' ? 'Equipment approved' : 'Equipment declined', message: `${bk.qty} x ${bk.equipment.name} for "${bk.event.title}" was ${b.action === 'approve' ? 'approved' : 'declined'}.${b.adminNote ? ` Note: ${E.clean(b.adminNote, 200)}` : ''}`, link: `/organizer/events/${bk.eventId}/equipment`, type: 'GENERAL', refKey: `equip:${id}:${b.action}` });
  }
  await audit(req, `equipment.${b.action}`, 'EquipmentBooking', id, { eventId: bk.eventId });
  res.json({ status: b.action === 'approve' ? 'APPROVED' : 'DECLINED' });
});

module.exports = { catalogue, create, update, forEvent, request, cancel, requests, decide };
