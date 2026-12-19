const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { canManageEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const L = require('../utils/lostFound');

const loadEvent = async (eventId) => {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, title: true, organizerId: true, status: true, startsAt: true, endsAt: true } });
  if (!event) throw new HttpError(404, 'Event not found');
  return event;
};
async function access(event, user) {
  if (canManageEvent(user, event)) return { canManage: true, allowed: true };
  if (user.role !== 'STUDENT') return { canManage: false, allowed: false };
  const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId: event.id, userId: user.id } }, select: { status: true } });
  return { canManage: false, allowed: Boolean(reg && reg.status === 'REGISTERED') };
}

// GET /api/lost-found/event/:eventId
const list = asyncHandler(async (req, res) => {
  const event = await loadEvent(parseId(req.params.eventId, 'event id'));
  const a = await access(event, req.user);
  if (!a.allowed) return res.json({ allowed: false, items: [] });
  const rows = await prisma.lostFoundItem.findMany({ where: { eventId: event.id }, include: { user: { select: { name: true } } }, orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], take: 100 });
  res.json({ allowed: true, canManage: a.canManage, closedReason: L.postWindow(event), items: rows.map((r) => L.shape(r, req.user.id)) });
});

// POST /api/lost-found/event/:eventId  { kind, title, description, place }
const post = asyncHandler(async (req, res) => {
  const event = await loadEvent(parseId(req.params.eventId, 'event id'));
  if (!(await access(event, req.user)).allowed) throw new HttpError(403, 'Only people at this event can post here.');
  const w = L.postWindow(event);
  if (w) throw new HttpError(409, w);
  const p = L.parseItem(req.body);
  if (p.error) throw new HttpError(400, p.error);
  if ((await prisma.lostFoundItem.count({ where: { eventId: event.id, userId: req.user.id, status: 'OPEN' } })) >= 5) throw new HttpError(429, 'You already have 5 open posts. Mark some as sorted first.');
  const row = await prisma.lostFoundItem.create({ data: { eventId: event.id, userId: req.user.id, ...p.data }, include: { user: { select: { name: true } } } });
  res.status(201).json({ item: L.shape(row, req.user.id) });
});

// POST /api/lost-found/:id/respond  { message } - "that is mine" / "I found it": the poster is told who you are and how to reach you.
const respond = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'item id');
  const item = await prisma.lostFoundItem.findUnique({ where: { id } });
  if (!item || item.status !== 'OPEN') throw new HttpError(404, 'This post is closed.');
  const event = await loadEvent(item.eventId);
  if (!(await access(event, req.user)).allowed) throw new HttpError(403, 'Only people at this event can reply here.');
  if (item.userId === req.user.id) throw new HttpError(409, 'This is your own post.');
  const msg = L.clean(req.body && req.body.message, 200);
  const who = item.kind === 'FOUND' ? 'says it is theirs' : 'says they found it';
  await notify(prisma, [item.userId], {
    title: item.kind === 'FOUND' ? 'Someone claims your found item' : 'Someone found your item',
    message: `${req.user.name} (${req.user.email}) ${who}: "${item.title}" at "${event.title}".${msg ? ` They wrote: ${msg}` : ''} Contact them to sort it out, then mark the post as sorted.`,
    link: `/events/${event.id}`, type: 'GENERAL', refKey: `lf:${id}:${req.user.id}`,
  });
  res.json({ sent: true });
});

// PATCH /api/lost-found/:id/resolve  (the poster or an organiser)
const resolve = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'item id');
  const item = await prisma.lostFoundItem.findUnique({ where: { id } });
  if (!item) throw new HttpError(404, 'Not found');
  const event = await loadEvent(item.eventId);
  if (item.userId !== req.user.id && !canManageEvent(req.user, event)) throw new HttpError(403, 'Not allowed');
  await prisma.lostFoundItem.update({ where: { id }, data: { status: 'RESOLVED', resolvedAt: new Date() } });
  res.json({ status: 'RESOLVED' });
});

// DELETE /api/lost-found/:id  (the poster or an organiser)
const remove = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'item id');
  const item = await prisma.lostFoundItem.findUnique({ where: { id } });
  if (!item) throw new HttpError(404, 'Not found');
  const event = await loadEvent(item.eventId);
  if (item.userId !== req.user.id && !canManageEvent(req.user, event)) throw new HttpError(403, 'Not allowed');
  await prisma.lostFoundItem.delete({ where: { id } });
  res.json({ removed: true });
});

module.exports = { list, post, respond, resolve, remove };
