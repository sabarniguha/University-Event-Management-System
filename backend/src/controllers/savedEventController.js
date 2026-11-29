const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const { markClashes, mergeKinds, parseDay } = require('../utils/myCalendar');

const pick = { id: true, title: true, startsAt: true, endsAt: true, venue: true, mode: true, category: true, status: true };
const DAY = 86400000;

// GET /api/saved  - the events I saved, soonest first (published ones only)
const list = asyncHandler(async (req, res) => {
  const rows = await prisma.savedEvent.findMany({ where: { userId: req.user.id, event: { status: 'PUBLISHED' } }, include: { event: { select: pick } }, orderBy: { createdAt: 'desc' }, take: 200 });
  const events = rows.map((r) => r.event).sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  res.json({ events, ids: events.map((e) => e.id) });
});

// GET /api/saved/event/:eventId  - is this event saved by me?
const status = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const row = await prisma.savedEvent.findUnique({ where: { userId_eventId: { userId: req.user.id, eventId } }, select: { id: true } });
  res.json({ saved: Boolean(row) });
});

// PUT /api/saved/event/:eventId  - save (idempotent)
const save = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, status: true } });
  if (!event || event.status !== 'PUBLISHED') throw new HttpError(404, 'Event not found');
  await prisma.savedEvent.upsert({ where: { userId_eventId: { userId: req.user.id, eventId } }, update: {}, create: { userId: req.user.id, eventId } });
  res.json({ saved: true });
});

// DELETE /api/saved/event/:eventId  - remove (idempotent)
const unsave = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  await prisma.savedEvent.deleteMany({ where: { userId: req.user.id, eventId } });
  res.json({ saved: false });
});

// GET /api/saved/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD  (at most 70 days)
//  student   : events I registered for, am waitlisted for or saved, with time conflicts flagged
//  organiser : every published event on campus plus my own events and ones I co-organise, with same-venue clashes flagged
//  admin     : every event except drafts, with same-venue clashes flagged
const calendar = asyncHandler(async (req, res) => {
  const from = parseDay(req.query.from);
  const to = parseDay(req.query.to);
  if (!from || !to || to <= from) throw new HttpError(400, 'Send from and to as YYYY-MM-DD');
  if (to - from > 70 * DAY) throw new HttpError(400, 'Ask for at most 70 days at a time');
  const window = { startsAt: { lt: to }, endsAt: { gt: from } };
  const u = req.user;
  let rows = [];

  if (u.role === 'STUDENT') {
    const [regs, saved] = await Promise.all([
      prisma.registration.findMany({ where: { userId: u.id, status: { in: ['REGISTERED', 'WAITLISTED', 'PENDING', 'AWAITING_PAYMENT'] }, event: { status: 'PUBLISHED', ...window } }, select: { status: true, event: { select: pick } }, take: 500 }),
      prisma.savedEvent.findMany({ where: { userId: u.id, event: { status: 'PUBLISHED', ...window } }, select: { event: { select: pick } }, take: 500 }),
    ]);
    rows = [
      ...regs.map((r) => ({ ...r.event, kind: r.status === 'REGISTERED' ? 'registered' : 'waitlisted' })),
      ...saved.map((s) => ({ ...s.event, kind: 'saved' })),
    ];
    return res.json({ mode: 'time', items: markClashes(mergeKinds(rows), 'time') });
  }

  if (u.role === 'ADMIN') {
    const events = await prisma.event.findMany({ where: { status: { not: 'DRAFT' }, ...window }, select: pick, orderBy: { startsAt: 'asc' }, take: 500 });
    return res.json({ mode: 'venue', items: markClashes(mergeKinds(events.map((e) => ({ ...e, kind: 'event' }))), 'venue') });
  }

  const [all, mine, co] = await Promise.all([
    prisma.event.findMany({ where: { status: 'PUBLISHED', ...window }, select: pick, take: 500 }),
    prisma.event.findMany({ where: { organizerId: u.id, status: { not: 'CANCELLED' }, ...window }, select: pick, take: 500 }),
    prisma.eventCoOrganizer.findMany({ where: { userId: u.id, event: window }, select: { event: { select: pick } }, take: 500 }),
  ]);
  rows = [...all.map((e) => ({ ...e, kind: 'event' })), ...mine.map((e) => ({ ...e, kind: 'hosting' })), ...co.map((c) => ({ ...c.event, kind: 'co-organising' }))];
  res.json({ mode: 'venue', items: markClashes(mergeKinds(rows), 'venue') });
});

module.exports = { list, status, save, unsave, calendar };
