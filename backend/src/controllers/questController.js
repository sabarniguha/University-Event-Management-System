const prisma = require('../utils/prismaClient');
const asyncHandler = require('../utils/asyncHandler');
const Q = require('../utils/quests');

// GET /api/quests  (students) - this week's quests and the last 3 weeks
const mine = asyncHandler(async (req, res) => {
  const now = new Date();
  const starts = Q.weeks(now, 4);
  const since = starts[0];
  const uid = req.user.id;
  const [regs, attended, rated, saved] = await Promise.all([
    prisma.registration.findMany({ where: { userId: uid, status: { in: ['REGISTERED', 'WAITLISTED'] }, createdAt: { gte: since } }, select: { createdAt: true }, take: 2000 }),
    prisma.attendance.findMany({ where: { status: 'PRESENT', registration: { userId: uid }, createdAt: { gte: since } }, select: { createdAt: true, checkedInAt: true, registration: { select: { event: { select: { category: true } } } } }, take: 2000 }),
    prisma.feedback.findMany({ where: { userId: uid, createdAt: { gte: since } }, select: { createdAt: true }, take: 2000 }),
    prisma.savedEvent.findMany({ where: { userId: uid, createdAt: { gte: since } }, select: { createdAt: true }, take: 2000 }),
  ]);
  const blank = () => ({ registered: 0, attended: 0, rated: 0, saved: 0, cats: new Set() });
  const buckets = starts.map(blank);
  const put = (date, fn) => { const i = Q.weekIndex(date, starts); if (i >= 0) fn(buckets[i]); };
  regs.forEach((r) => put(r.createdAt, (b) => { b.registered += 1; }));
  attended.forEach((a) => put(a.checkedInAt || a.createdAt, (b) => { b.attended += 1; if (a.registration.event.category) b.cats.add(a.registration.event.category); }));
  rated.forEach((f) => put(f.createdAt, (b) => { b.rated += 1; }));
  saved.forEach((s) => put(s.createdAt, (b) => { b.saved += 1; }));

  const results = buckets.map((b) => Q.evaluate({ ...b, categories: b.cats.size }));
  const doneByWeek = results.map((r) => r.done);
  const end = (d) => new Date(d.getTime() + 7 * 86400000);
  res.json({
    goal: Q.GOAL,
    streak: Q.streak(doneByWeek),
    thisWeek: { ...results[results.length - 1], startsAt: starts[starts.length - 1], endsAt: end(starts[starts.length - 1]) },
    history: results.slice(0, -1).map((r, i) => ({ startsAt: starts[i], done: r.done, won: r.done >= Q.GOAL })).reverse(),
  });
});

module.exports = { mine };
