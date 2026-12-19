const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { canManageEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const M = require('../utils/materials');

const loadEvent = async (eventId) => {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, title: true, organizerId: true, status: true } });
  if (!event) throw new HttpError(404, 'Event not found');
  return event;
};

// Managers see everything; a student needs a confirmed seat (or to have been marked present).
async function access(event, user) {
  if (canManageEvent(user, event)) return { canManage: true, allowed: true };
  if (user.role !== 'STUDENT') return { canManage: false, allowed: false };
  const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId: event.id, userId: user.id } }, select: { status: true } });
  return { canManage: false, allowed: Boolean(reg && reg.status === 'REGISTERED') };
}
const shape = (m) => ({ id: m.id, title: m.title, url: m.url, kind: m.kind, note: m.note, createdAt: m.createdAt });

// GET /api/materials/event/:eventId -> { allowed, canManage, items }
const list = asyncHandler(async (req, res) => {
  const event = await loadEvent(parseId(req.params.eventId, 'event id'));
  const a = await access(event, req.user);
  if (!a.allowed) return res.json({ allowed: false, canManage: false, items: [] });
  const rows = await prisma.eventMaterial.findMany({ where: { eventId: event.id }, orderBy: { createdAt: 'desc' }, take: 100 });
  res.json({ allowed: true, canManage: a.canManage, items: rows.map(shape) });
});

// POST /api/materials/event/:eventId  (organiser / co-organiser / admin)
const add = asyncHandler(async (req, res) => {
  const event = await loadEvent(parseId(req.params.eventId, 'event id'));
  if (!(await access(event, req.user)).canManage) throw new HttpError(403, 'You do not manage this event');
  const p = M.parseItem(req.body);
  if (p.error) throw new HttpError(400, p.error);
  if ((await prisma.eventMaterial.count({ where: { eventId: event.id } })) >= 50) throw new HttpError(400, 'An event can have up to 50 materials.');
  const row = await prisma.eventMaterial.create({ data: { eventId: event.id, addedById: req.user.id, ...p.data } });
  if (event.status === 'PUBLISHED') {
    const regs = await prisma.registration.findMany({ where: { eventId: event.id, status: 'REGISTERED' }, select: { userId: true }, take: 5000 });
    // One notification per event per day, however many items are added.
    await notify(prisma, regs.map((r) => r.userId), { title: 'New material shared', message: `"${event.title}" has new material: ${row.title}.`, link: `/events/${event.id}`, type: 'GENERAL', refKey: `materials:${event.id}:${new Date().toISOString().slice(0, 10)}` });
  }
  res.status(201).json({ item: shape(row) });
});

// DELETE /api/materials/:id
const remove = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'material id');
  const row = await prisma.eventMaterial.findUnique({ where: { id } });
  if (!row) throw new HttpError(404, 'Not found');
  const event = await loadEvent(row.eventId);
  if (!(await access(event, req.user)).canManage) throw new HttpError(403, 'You do not manage this event');
  await prisma.eventMaterial.delete({ where: { id } });
  res.json({ removed: true });
});

module.exports = { list, add, remove };
