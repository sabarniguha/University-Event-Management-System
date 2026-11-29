const prisma = require('../utils/prismaClient');
const asyncHandler = require('../utils/asyncHandler');
const { tally } = require('./rewardsController');
const { pointsOf, levelOf, shortName } = require('../utils/rewards');
const R = require('../utils/recognition');

// Per-organiser figures from finished, published events. Pure aggregation over three grouped reads.
async function organizerStats(onlyId = null) {
  const events = await prisma.event.findMany({
    where: { status: 'PUBLISHED', endsAt: { lt: new Date() }, ...(onlyId ? { organizerId: onlyId } : {}) },
    select: { id: true, organizerId: true, category: true },
    take: 20000,
  });
  const ids = events.map((e) => e.id);
  if (ids.length === 0) return new Map();
  const [present, rated] = await Promise.all([
    prisma.$queryRaw`SELECT r."eventId" AS "eventId", COUNT(*)::int AS n FROM "Attendance" a JOIN "Registration" r ON r.id = a."registrationId"
      WHERE a.status = 'PRESENT' AND r."eventId" = ANY(${ids}) GROUP BY r."eventId"`,
    prisma.feedback.groupBy({ by: ['eventId'], where: { eventId: { in: ids } }, _avg: { rating: true }, _count: { _all: true } }),
  ]);
  const attendBy = new Map(present.map((r) => [r.eventId, r.n]));
  const ratedBy = new Map(rated.map((r) => [r.eventId, r]));
  const out = new Map();
  const cats = new Map();
  for (const e of events) {
    if (!out.has(e.organizerId)) { out.set(e.organizerId, { ...R.emptyOrganizer(), sum: 0 }); cats.set(e.organizerId, new Set()); }
    const s = out.get(e.organizerId);
    s.events += 1;
    s.attendees += attendBy.get(e.id) || 0;
    const f = ratedBy.get(e.id);
    if (f) { s.ratings += f._count._all; s.sum += (f._avg.rating || 0) * f._count._all; }
    if (e.category) cats.get(e.organizerId).add(e.category);
  }
  for (const [id, s] of out) { s.categories = cats.get(id).size; s.avgRating = s.ratings ? Math.round((s.sum / s.ratings) * 10) / 10 : 0; delete s.sum; }
  return out;
}

// GET /api/recognition/me  (organisers and admins) - own badges and figures
const me = asyncHandler(async (req, res) => {
  if (req.user.role === 'ADMIN') {
    const [reviewed, announcements, organizerReviews] = await Promise.all([
      prisma.event.count({ where: { reviewedById: req.user.id } }),
      prisma.announcement.count({ where: { authorId: req.user.id, status: 'PUBLISHED' } }),
      prisma.organizerProfile.count({ where: { reviewedById: req.user.id } }),
    ]);
    const stats = { reviewed, announcements, organizerReviews };
    return res.json({ role: 'ADMIN', stats, badges: R.evaluate(R.ADMIN_BADGES, stats) });
  }
  const stats = (await organizerStats(req.user.id)).get(req.user.id) || R.emptyOrganizer();
  res.json({ role: 'ORGANIZER', stats, badges: R.evaluate(R.ORGANIZER_BADGES, stats) });
});

// GET /api/recognition/organisers  (organisers and admins) - top organisers by attendees reached
const organisers = asyncHandler(async (req, res) => {
  const all = await organizerStats();
  const ranked = [...all.entries()].map(([userId, s]) => ({ userId, ...s })).sort((a, b) => b.attendees - a.attendees || b.events - a.events || a.userId - b.userId).slice(0, 10);
  const users = await prisma.user.findMany({ where: { id: { in: ranked.map((r) => r.userId) }, isActive: true }, select: { id: true, name: true } });
  const byId = new Map(users.map((u) => [u.id, u]));
  const list = ranked.filter((r) => byId.has(r.userId)).map((r, i) => ({
    rank: i + 1, name: byId.get(r.userId).name, events: r.events, attendees: r.attendees, avgRating: r.avgRating, ratings: r.ratings,
    badges: R.evaluate(R.ORGANIZER_BADGES, r).filter((b) => b.earned).length, isMe: r.userId === req.user.id,
  }));
  res.json({ organisers: list });
});

// GET /api/recognition/students?department=  (everyone signed in) - students with the most activity, optionally for one department.
// Students and organisers see shortened names; admins see full names.
const students = asyncHandler(async (req, res) => {
  const department = String(req.query.department || '').trim().slice(0, 80);
  const all = await tally();
  const ranked = [...all.entries()].map(([userId, s]) => ({ userId, s, score: R.activityScore(s), points: pointsOf(s) })).filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.userId - b.userId);
  const where = { role: 'STUDENT', isActive: true };
  const [deptRows, users] = await Promise.all([
    prisma.user.findMany({ where: { ...where, department: { not: null } }, select: { department: true }, distinct: ['department'], orderBy: { department: 'asc' }, take: 100 }),
    prisma.user.findMany({ where: { ...where, id: { in: ranked.slice(0, 2000).map((r) => r.userId) }, ...(department ? { department } : {}) }, select: { id: true, name: true, department: true } }),
  ]);
  const byId = new Map(users.map((u) => [u.id, u]));
  const full = req.user.role === 'ADMIN';
  const list = ranked.filter((r) => byId.has(r.userId)).slice(0, 10).map((r, i) => ({
    rank: i + 1, name: full ? byId.get(r.userId).name : shortName(byId.get(r.userId).name), department: byId.get(r.userId).department || null,
    attended: r.s.attended, feedback: r.s.feedback, points: r.points, level: levelOf(r.points), isMe: r.userId === req.user.id,
  }));
  res.json({ department: department || null, departments: deptRows.map((d) => d.department).filter(Boolean), students: list });
});

module.exports = { me, organisers, students, organizerStats };
