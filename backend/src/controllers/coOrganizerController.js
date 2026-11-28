const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { loadManagedEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const { audit } = require('../utils/audit');
const co = require('../utils/coOrganizers');

const MAX_CO = 10;
const isOwner = (user, event) => user.role === 'ADMIN' || event.organizerId === user.id;

// GET /api/co-organisers/event/:eventId  (anyone who manages the event)
const list = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  const [rows, owner] = await Promise.all([
    prisma.eventCoOrganizer.findMany({ where: { eventId }, orderBy: { createdAt: 'asc' }, include: { user: { select: { id: true, name: true, email: true } } } }),
    prisma.user.findUnique({ where: { id: event.organizerId }, select: { id: true, name: true, email: true } }),
  ]);
  res.json({ event: { id: event.id, title: event.title }, owner, canEdit: isOwner(req.user, event), coOrganizers: rows.map((r) => ({ userId: r.userId, name: r.user.name, email: r.user.email })) });
});

// POST /api/co-organisers/event/:eventId  { email }  (owner or admin)
const add = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  if (!isOwner(req.user, event)) throw new HttpError(403, 'Only the event owner can add co-organisers');
  const { email } = z.object({ email: z.string().trim().toLowerCase().email().max(200) }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, role: true, isActive: true } });
  if (!user || !user.isActive) throw new HttpError(404, 'No active account uses that email.');
  if (user.role !== 'ORGANIZER') throw new HttpError(400, 'Only organiser accounts can be co-organisers. Students can be added as event staff instead.');
  if (user.id === event.organizerId) throw new HttpError(400, 'That person already owns this event');
  if ((await prisma.eventCoOrganizer.count({ where: { eventId } })) >= MAX_CO) throw new HttpError(400, `An event can have up to ${MAX_CO} co-organisers`);
  await prisma.eventCoOrganizer.upsert({ where: { eventId_userId: { eventId, userId: user.id } }, update: {}, create: { eventId, userId: user.id, addedById: req.user.id } });
  co.add(eventId, user.id);
  await notify(prisma, user.id, { title: 'You are a co-organiser', message: `${req.user.name} added you as a co-organiser of "${event.title}". You can manage its registrations, attendance and certificates.`, link: `/organizer/events/${eventId}/registrations`, type: 'STAFF' });
  await audit(req, 'event.coorganiser.add', 'Event', eventId, { userId: user.id });
  res.status(201).json({ added: { userId: user.id, name: user.name } });
});

// DELETE /api/co-organisers/event/:eventId/:userId  (owner, admin, or the co-organiser leaving)
const remove = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const userId = parseId(req.params.userId, 'user id');
  const event = await loadManagedEvent(eventId, req.user);
  if (!isOwner(req.user, event) && userId !== req.user.id) throw new HttpError(403, 'Only the event owner can remove a co-organiser');
  await prisma.eventCoOrganizer.deleteMany({ where: { eventId, userId } });
  co.remove(eventId, userId);
  await audit(req, 'event.coorganiser.remove', 'Event', eventId, { userId });
  res.json({ removed: true });
});

// GET /api/co-organisers/mine - events I co-organise
const mine = asyncHandler(async (req, res) => {
  const rows = await prisma.eventCoOrganizer.findMany({
    where: { userId: req.user.id }, orderBy: { createdAt: 'desc' },
    include: { event: { select: { id: true, title: true, status: true, startsAt: true, venue: true, organizer: { select: { name: true } } } } },
  });
  res.json({ events: rows.map((r) => ({ ...r.event, owner: r.event.organizer?.name || '', organizer: undefined })) });
});

module.exports = { list, add, remove, mine };
