const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const J = require('../utils/journal');

const loadEvent = async (id) => {
  const e = await prisma.event.findUnique({ where: { id }, select: { id: true, title: true, startsAt: true } });
  if (!e) throw new HttpError(404, 'Event not found');
  return e;
};
const regOf = (eventId, userId) => prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId } }, select: { status: true } });

// GET /api/journal/event/:eventId
const forEvent = asyncHandler(async (req, res) => {
  const event = await loadEvent(parseId(req.params.eventId, 'event id'));
  const [reg, note] = await Promise.all([regOf(event.id, req.user.id), prisma.eventNote.findUnique({ where: { userId_eventId: { userId: req.user.id, eventId: event.id } } })]);
  const allowed = J.canWrite({ event, reg });
  res.json({ allowed: allowed || Boolean(note), text: note ? note.text : '', updatedAt: note ? note.updatedAt : null, max: J.MAX });
});

// PUT /api/journal/event/:eventId { text }
const save = asyncHandler(async (req, res) => {
  const event = await loadEvent(parseId(req.params.eventId, 'event id'));
  const n = J.parseNote(req.body.text);
  if (n.error) throw new HttpError(400, n.error);
  if (!J.canWrite({ event, reg: await regOf(event.id, req.user.id) })) throw new HttpError(409, 'You can write notes once an event you joined has started.');
  await prisma.eventNote.upsert({ where: { userId_eventId: { userId: req.user.id, eventId: event.id } }, create: { userId: req.user.id, eventId: event.id, text: n.text }, update: { text: n.text, updatedAt: new Date() } });
  res.json({ saved: true });
});

// DELETE /api/journal/event/:eventId
const remove = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  await prisma.eventNote.deleteMany({ where: { userId: req.user.id, eventId } });
  res.json({ removed: true });
});

// GET /api/journal -> all my notes, newest first
const all = asyncHandler(async (req, res) => {
  const rows = await prisma.eventNote.findMany({ where: { userId: req.user.id }, orderBy: { updatedAt: 'desc' }, take: 200, include: { event: { select: { id: true, title: true, startsAt: true } } } });
  res.json({ notes: rows.map((r) => ({ id: r.id, text: r.text, updatedAt: r.updatedAt, event: r.event })) });
});

module.exports = { forEvent, save, remove, all };
