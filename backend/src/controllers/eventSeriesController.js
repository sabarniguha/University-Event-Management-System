const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { loadManagedEvent, canManageEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { audit } = require('../utils/audit');
const { notifyAdmins } = require('../utils/notify');
const { notifyFollowers } = require('../utils/followers');
const { getSettings } = require('../utils/settings');
const { findClashes } = require('../utils/venueClash');
const { FREQUENCIES, MAX_OCCURRENCES, occurrences, copyData } = require('../utils/series');

const planSchema = z.object({
  eventId: z.coerce.number().int().positive(),
  frequency: z.enum(['WEEKLY', 'BIWEEKLY', 'MONTHLY']),
  count: z.coerce.number().int().min(2, 'A series needs at least 2 events').max(MAX_OCCURRENCES, `At most ${MAX_OCCURRENCES} events in one series`),
});

const brief = (e) => ({ id: e.id, title: e.title, status: e.status, startsAt: e.startsAt, endsAt: e.endsAt, venue: e.venue });

async function loadSeries(id, user) {
  const series = await prisma.eventSeries.findUnique({ where: { id }, include: { events: { orderBy: { startsAt: 'asc' } } } });
  if (!series) throw new HttpError(404, 'Series not found');
  if (user.role !== 'ADMIN' && series.ownerId !== user.id && !series.events.some((e) => canManageEvent(user, e))) throw new HttpError(403, 'You do not manage this series');
  return series;
}

// GET /api/event-series/preview?eventId=&frequency=&count=  - the dates that would be created, with venue clashes
const preview = asyncHandler(async (req, res) => {
  const { eventId, frequency, count } = planSchema.parse(req.query);
  const event = await loadManagedEvent(eventId, req.user);
  if (event.seriesId) throw new HttpError(409, 'This event is already part of a series');
  if (event.endsAt < new Date()) throw new HttpError(400, 'This event has already ended. Pick an upcoming event to repeat.');
  const dates = occurrences(event, frequency, count);
  const rows = [];
  for (let i = 0; i < dates.length; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    const clashes = i === 0 || event.mode === 'ONLINE' ? [] : await findClashes({ venue: event.venue, startsAt: dates[i].startsAt, endsAt: dates[i].endsAt, excludeId: event.id });
    rows.push({ number: i + 1, startsAt: dates[i].startsAt, endsAt: dates[i].endsAt, original: i === 0, clashes: clashes.map((c) => ({ id: c.id, title: c.title })) });
  }
  res.json({ title: event.title, frequency: FREQUENCIES[frequency], dates: rows });
});

// POST /api/event-series  { eventId, frequency, count }
// The chosen event stays as occurrence 1. The others are created as drafts so nothing goes live until the organiser says so.
const create = asyncHandler(async (req, res) => {
  const { eventId, frequency, count } = planSchema.parse(req.body);
  const event = await loadManagedEvent(eventId, req.user);
  if (event.seriesId) throw new HttpError(409, 'This event is already part of a series');
  if (event.endsAt < new Date()) throw new HttpError(400, 'Pick an upcoming event to repeat');

  const series = await prisma.$transaction(async (tx) => {
    const s = await tx.eventSeries.create({ data: { ownerId: event.organizerId, title: event.title, frequency, count } });
    await tx.event.update({ where: { id: event.id }, data: { seriesId: s.id } });
    for (let i = 1; i < count; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await tx.event.create({ data: { ...copyData(event, frequency, i), seriesId: s.id } });
    }
    return s;
  }, { timeout: 30000 });
  await audit(req, 'event.series.create', 'Event', event.id, { seriesId: series.id, frequency, count });
  const full = await prisma.eventSeries.findUnique({ where: { id: series.id }, include: { events: { orderBy: { startsAt: 'asc' } } } });
  res.status(201).json({ series: { id: full.id, title: full.title, frequency: FREQUENCIES[full.frequency], events: full.events.map(brief) } });
});

// GET /api/event-series/for-event/:eventId  - the series an event belongs to, if any
const forEvent = asyncHandler(async (req, res) => {
  const event = await loadManagedEvent(parseId(req.params.eventId, 'event id'), req.user);
  if (!event.seriesId) return res.json({ series: null });
  const s = await loadSeries(event.seriesId, req.user);
  res.json({ series: { id: s.id, title: s.title, frequency: FREQUENCIES[s.frequency], events: s.events.map(brief) } });
});

// POST /api/event-series/:id/publish  - sends every draft of the series for publishing the way a single event would be
const publishAll = asyncHandler(async (req, res) => {
  const series = await loadSeries(parseId(req.params.id, 'series id'), req.user);
  const settings = await getSettings();
  const drafts = series.events.filter((e) => e.status === 'DRAFT' && e.endsAt > new Date());
  if (drafts.length === 0) throw new HttpError(400, 'There are no drafts left to publish');
  const status = req.user.role === 'ADMIN' || !settings.requireEventApproval ? 'PUBLISHED' : 'PENDING_APPROVAL';
  await prisma.event.updateMany({ where: { id: { in: drafts.map((d) => d.id) }, status: 'DRAFT' }, data: { status, submittedAt: status === 'PENDING_APPROVAL' ? new Date() : null } });
  if (status === 'PENDING_APPROVAL') {
    await notifyAdmins(prisma, { title: 'Events awaiting approval', message: `${req.user.name} submitted ${drafts.length} events of the series "${series.title}" for review.`, link: '/admin/approvals', type: 'APPROVAL' });
  } else {
    drafts.forEach((d) => notifyFollowers({ ...d, status }));
  }
  await audit(req, 'event.series.publish', 'EventSeries', series.id, { events: drafts.length, status });
  res.json({ published: status === 'PUBLISHED' ? drafts.length : 0, submitted: status === 'PENDING_APPROVAL' ? drafts.length : 0 });
});

// DELETE /api/event-series/:id/drafts  - undo: removes the occurrences that are still drafts (published ones are kept)
const discardDrafts = asyncHandler(async (req, res) => {
  const series = await loadSeries(parseId(req.params.id, 'series id'), req.user);
  const done = await prisma.event.deleteMany({ where: { seriesId: series.id, status: 'DRAFT' } });
  await audit(req, 'event.series.discard', 'EventSeries', series.id, { removed: done.count });
  res.json({ removed: done.count });
});

module.exports = { preview, create, forEvent, publishAll, discardDrafts };
