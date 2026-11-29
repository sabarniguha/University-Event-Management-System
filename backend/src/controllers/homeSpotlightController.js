const prisma = require('../utils/prismaClient');
const asyncHandler = require('../utils/asyncHandler');

// Public: the best-rated events (by students who attended) for the home page "Top rated" tab.
const include = { organizer: { select: { id: true, name: true } }, _count: { select: { registrations: { where: { status: 'REGISTERED' } } } } };
const asList = (v) => (Array.isArray(v) ? v : []);

let cache = { at: 0, body: null };
const TTL = 5 * 60 * 1000;

const topRated = asyncHandler(async (req, res) => {
  if (cache.body && Date.now() - cache.at < TTL) return res.json(cache.body);
  const groups = await prisma.feedback.groupBy({ by: ['eventId'], _avg: { rating: true }, _count: { _all: true } });
  const ranked = groups
    .map((g) => ({ eventId: g.eventId, average: Math.round(g._avg.rating * 10) / 10, count: g._count._all }))
    .sort((a, b) => b.average - a.average || b.count - a.count)
    .slice(0, 30);
  const events = ranked.length ? await prisma.event.findMany({ where: { id: { in: ranked.map((r) => r.eventId) }, status: 'PUBLISHED' }, include }) : [];
  const byId = new Map(events.map((e) => [e.id, e]));
  const out = ranked.filter((r) => byId.has(r.eventId)).slice(0, 6).map((r) => {
    const { _count, ...e } = byId.get(r.eventId);
    return { ...e, agenda: asList(e.agenda), speakers: asList(e.speakers), team: asList(e.team), faqs: asList(e.faqs), registeredCount: _count.registrations, rating: { average: r.average, count: r.count } };
  });
  const body = { events: out };
  cache = { at: Date.now(), body };
  res.json(body);
});

module.exports = { topRated };
