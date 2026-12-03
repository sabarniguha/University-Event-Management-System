const prisma = require('../utils/prismaClient');
const asyncHandler = require('../utils/asyncHandler');
const P = require('../utils/planner');

// GET /api/planner/best-time?category=  (organisers and admins)
// Looks at published events from the last 12 months (optionally one category), then suggests dates in the next 4 weeks.
const bestTime = asyncHandler(async (req, res) => {
  const now = new Date();
  const category = String(req.query.category || '').trim().slice(0, 60);
  const since = new Date(now.getTime() - 365 * 86400000);
  const [past, upcoming, cats] = await Promise.all([
    prisma.event.findMany({ where: { status: 'PUBLISHED', endsAt: { lt: now }, startsAt: { gte: since }, ...(category ? { category } : {}) }, select: { id: true, startsAt: true }, take: 5000 }),
    prisma.event.findMany({ where: { status: 'PUBLISHED', startsAt: { gt: now, lt: new Date(now.getTime() + 35 * 86400000) } }, select: { startsAt: true }, take: 2000 }),
    prisma.event.findMany({ where: { status: 'PUBLISHED' }, select: { category: true }, distinct: ['category'], take: 100 }),
  ]);
  const ids = past.map((e) => e.id);
  let registered = new Map(); let present = new Map();
  if (ids.length) {
    const [regs, pres] = await Promise.all([
      prisma.registration.groupBy({ by: ['eventId'], where: { eventId: { in: ids }, status: 'REGISTERED' }, _count: { _all: true } }),
      prisma.$queryRaw`SELECT r."eventId" AS "eventId", COUNT(*)::int AS n FROM "Attendance" a JOIN "Registration" r ON r.id = a."registrationId"
        WHERE a.status = 'PRESENT' AND r."eventId" = ANY(${ids}) GROUP BY r."eventId"`,
    ]);
    registered = new Map(regs.map((r) => [r.eventId, r._count._all]));
    present = new Map(pres.map((r) => [r.eventId, r.n]));
  }
  const rows = past.map((e) => ({ startsAt: e.startsAt, registered: registered.get(e.id) || 0, present: present.get(e.id) || 0 }));
  const weekdays = P.byWeekday(rows);
  const slots = P.bySlot(rows);
  res.json({
    category: category || null,
    categories: cats.map((c) => c.category).filter(Boolean).sort(),
    basedOn: rows.length,
    weekdays, slots,
    bestWeekday: P.best(weekdays), bestSlot: P.best(slots),
    suggestions: P.suggest(weekdays, upcoming, now),
  });
});

module.exports = { bestTime };
