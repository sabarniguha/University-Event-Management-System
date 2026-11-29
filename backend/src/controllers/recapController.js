const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { canManageEvent, loadManagedEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { audit } = require('../utils/audit');

const clean = (s) => String(s || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim();
const bodySchema = z.object({
  summary: z.string().trim().min(20, 'Write at least a couple of sentences').max(1500),
  highlights: z.array(z.string().trim().min(2).max(120)).max(5).default([]),
});

// GET /api/recaps/event/:eventId  (public for published, finished events). `canEdit` tells managers the form may be shown.
const get = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, status: true, organizerId: true, endsAt: true } });
  if (!event) throw new HttpError(404, 'Event not found');
  const manage = req.user ? canManageEvent(req.user, event) : false;
  if (event.status !== 'PUBLISHED' && !manage) throw new HttpError(404, 'Event not found');
  const ended = new Date(event.endsAt) <= new Date();
  const recap = await prisma.eventRecap.findUnique({ where: { eventId } });
  res.json({ ended, canEdit: manage && ended && event.status === 'PUBLISHED', recap: recap ? { summary: recap.summary, highlights: recap.highlights, author: recap.authorName, updatedAt: recap.updatedAt } : null });
});

// PUT /api/recaps/event/:eventId  { summary, highlights }  (organiser / co-organiser / admin, after the event ended)
const save = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  if (event.status !== 'PUBLISHED') throw new HttpError(400, 'Only published events can have a recap');
  if (new Date(event.endsAt) > new Date()) throw new HttpError(400, 'You can add a recap once the event has finished');
  const body = bodySchema.parse(req.body);
  const data = { summary: clean(body.summary), highlights: body.highlights.map(clean).filter(Boolean), authorName: req.user.name || 'Organiser' };
  const recap = await prisma.eventRecap.upsert({ where: { eventId }, update: data, create: { eventId, ...data } });
  await audit(req, 'event.recap_save', 'Event', eventId, {});
  res.json({ recap: { summary: recap.summary, highlights: recap.highlights } });
});

// DELETE /api/recaps/event/:eventId
const remove = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  await loadManagedEvent(eventId, req.user);
  await prisma.eventRecap.deleteMany({ where: { eventId } });
  await audit(req, 'event.recap_remove', 'Event', eventId, {});
  res.json({ ok: true });
});

// GET /api/recaps/recent  (public) - latest recaps for the home page, each with a cover photo, turnout and rating
const recent = asyncHandler(async (req, res) => {
  const rows = await prisma.eventRecap.findMany({
    where: { event: { status: 'PUBLISHED' } }, orderBy: { updatedAt: 'desc' }, take: 6,
    select: { summary: true, highlights: true, event: { select: { id: true, title: true, category: true, endsAt: true } } },
  });
  const ids = rows.map((r) => r.event.id);
  const [photos, present, rated] = ids.length === 0 ? [[], [], []] : await Promise.all([
    prisma.eventAsset.findMany({ where: { eventId: { in: ids }, kind: 'PHOTO', approved: true }, orderBy: [{ position: 'asc' }, { id: 'asc' }], select: { eventId: true, url: true } }),
    prisma.attendance.findMany({ where: { status: 'PRESENT', registration: { eventId: { in: ids } } }, select: { registration: { select: { eventId: true } } }, take: 20000 }),
    prisma.feedback.groupBy({ by: ['eventId'], where: { eventId: { in: ids } }, _avg: { rating: true }, _count: { _all: true } }),
  ]);
  const cover = new Map(); photos.forEach((p) => { if (!cover.has(p.eventId)) cover.set(p.eventId, p.url); });
  const turnout = new Map(); present.forEach((a) => turnout.set(a.registration.eventId, (turnout.get(a.registration.eventId) || 0) + 1));
  const stars = new Map(rated.map((r) => [r.eventId, r]));
  res.json({ recaps: rows.map((r) => {
    const f = stars.get(r.event.id);
    return {
      eventId: r.event.id, title: r.event.title, category: r.event.category, endedAt: r.event.endsAt,
      summary: r.summary.length > 220 ? `${r.summary.slice(0, 217)}...` : r.summary, highlights: r.highlights.slice(0, 2),
      cover: cover.get(r.event.id) || null, attended: turnout.get(r.event.id) || 0,
      rating: f && f._count._all > 0 ? Math.round(f._avg.rating * 10) / 10 : null,
    };
  }) });
});

module.exports = { get, save, remove, recent };
