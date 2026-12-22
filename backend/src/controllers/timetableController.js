const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const T = require('../utils/timetable');

const MAX_SLOTS = 60;

// GET /api/timetable -> my weekly classes
const list = asyncHandler(async (req, res) => {
  const rows = await prisma.classSlot.findMany({ where: { userId: req.user.id }, orderBy: [{ weekday: 'asc' }, { startMin: 'asc' }], take: MAX_SLOTS });
  res.json({ slots: rows.map(T.shape), timezone: T.campusTz() });
});

// POST /api/timetable { weekday, start, end, title }
const add = asyncHandler(async (req, res) => {
  const p = T.parseSlot(req.body);
  if (p.error) throw new HttpError(400, p.error);
  if ((await prisma.classSlot.count({ where: { userId: req.user.id } })) >= MAX_SLOTS) throw new HttpError(400, `You can keep up to ${MAX_SLOTS} classes.`);
  const same = await prisma.classSlot.findMany({ where: { userId: req.user.id, weekday: p.data.weekday } });
  if (same.some((s) => s.startMin < p.data.endMin && s.endMin > p.data.startMin)) throw new HttpError(409, 'That overlaps another class you already added on the same day.');
  const row = await prisma.classSlot.create({ data: { userId: req.user.id, ...p.data } });
  res.status(201).json({ slot: T.shape(row) });
});

// DELETE /api/timetable/:id
const remove = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'class id');
  const row = await prisma.classSlot.findUnique({ where: { id } });
  if (!row || row.userId !== req.user.id) throw new HttpError(404, 'Class not found');
  await prisma.classSlot.delete({ where: { id } });
  res.json({ removed: true });
});

// GET /api/timetable/clash/:eventId -> classes that overlap this event
const clash = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { startsAt: true, endsAt: true, mode: true } });
  if (!event) throw new HttpError(404, 'Event not found');
  const slots = await prisma.classSlot.findMany({ where: { userId: req.user.id }, take: MAX_SLOTS });
  res.json({ hasTimetable: slots.length > 0, clashes: slots.length ? T.clashes(slots, event.startsAt, event.endsAt) : [] });
});

// GET /api/timetable/fits -> upcoming events (next 30 days) that do not clash with any of my classes
const fits = asyncHandler(async (req, res) => {
  const slots = await prisma.classSlot.findMany({ where: { userId: req.user.id }, take: MAX_SLOTS });
  if (slots.length === 0) return res.json({ hasTimetable: false, events: [], skipped: 0 });
  const now = new Date();
  const mine = await prisma.registration.findMany({ where: { userId: req.user.id, status: { notIn: ['CANCELLED', 'REJECTED'] } }, select: { eventId: true } });
  const candidates = await prisma.event.findMany({
    where: {
      status: 'PUBLISHED', endsAt: { gt: now }, startsAt: { lt: new Date(now.getTime() + 30 * 24 * 3600 * 1000) },
      id: { notIn: mine.map((r) => r.eventId) },
      OR: [{ registrationDeadline: null }, { registrationDeadline: { gt: now } }],
    },
    orderBy: { startsAt: 'asc' }, take: 100,
    select: { id: true, title: true, venue: true, startsAt: true, endsAt: true, category: true, mode: true },
  });
  const free = candidates.filter((e) => T.clashes(slots, e.startsAt, e.endsAt).length === 0);
  res.json({ hasTimetable: true, events: free.slice(0, 12), skipped: candidates.length - free.length });
});

module.exports = { list, add, remove, clash, fits };
