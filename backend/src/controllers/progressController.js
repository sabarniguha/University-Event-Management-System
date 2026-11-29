const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const P = require('../utils/progress');

const CAP = 100000; // safety limit on rows read per metric
const T = (d, from) => ({ gte: from, lte: d });

// One metric: its series plus how this period compares with the last.
const metric = (key, label, unit, series, opts) => ({ key, label, unit, series, ...P.compare(series, opts) });

async function studentMetrics(user, buckets, from, now) {
  const [regs, present, certs, vol] = await Promise.all([
    prisma.registration.findMany({ where: { userId: user.id, status: 'REGISTERED', createdAt: T(now, from) }, select: { createdAt: true }, take: CAP }),
    prisma.attendance.findMany({ where: { status: 'PRESENT', registration: { userId: user.id }, createdAt: { gte: new Date(from.getTime() - 7 * 864e5) } }, select: { checkedInAt: true, createdAt: true }, take: CAP }),
    prisma.certificate.findMany({ where: { userId: user.id, revokedAt: null, issuedAt: T(now, from) }, select: { issuedAt: true }, take: CAP }),
    prisma.volunteerHours.findMany({ where: { userId: user.id, createdAt: T(now, from) }, select: { createdAt: true, hours: true }, take: CAP }),
  ]);
  return [
    metric('registrations', 'Events registered for', 'count', P.tally(regs, (r) => r.createdAt, buckets)),
    metric('attended', 'Events attended', 'count', P.tally(present, (r) => r.checkedInAt || r.createdAt, buckets)),
    metric('certificates', 'Certificates earned', 'count', P.tally(certs, (r) => r.issuedAt, buckets)),
    metric('volunteer', 'Volunteer hours', 'hours', P.tally(vol, (r) => r.createdAt, buckets, (r) => r.hours)),
  ];
}

// scope: { organizerId } for one organiser, {} for the whole platform
async function eventMetrics(scope, buckets, from, now, { users = false } = {}) {
  const evWhere = scope.organizerId ? { organizerId: scope.organizerId } : {};
  const regEvent = scope.organizerId ? { event: { organizerId: scope.organizerId } } : {};
  const [events, regs, present, certs, pays, fb, newUsers] = await Promise.all([
    prisma.event.findMany({ where: { ...evWhere, status: 'PUBLISHED', startsAt: T(now, from) }, select: { startsAt: true }, take: CAP }),
    prisma.registration.findMany({ where: { ...regEvent, status: 'REGISTERED', createdAt: T(now, from) }, select: { createdAt: true }, take: CAP }),
    prisma.attendance.findMany({ where: { status: 'PRESENT', registration: regEvent, createdAt: { gte: new Date(from.getTime() - 7 * 864e5) } }, select: { checkedInAt: true, createdAt: true }, take: CAP }),
    prisma.certificate.findMany({ where: { ...(scope.organizerId ? { event: { organizerId: scope.organizerId } } : {}), revokedAt: null, issuedAt: T(now, from) }, select: { issuedAt: true }, take: CAP }),
    prisma.payment.findMany({ where: { ...(scope.organizerId ? { event: { organizerId: scope.organizerId } } : {}), status: 'PAID', createdAt: { gte: new Date(from.getTime() - 7 * 864e5) } }, select: { paidAt: true, createdAt: true, amount: true }, take: CAP }),
    prisma.feedback.findMany({ where: { ...(scope.organizerId ? { event: { organizerId: scope.organizerId } } : {}), createdAt: T(now, from) }, select: { createdAt: true, rating: true }, take: CAP }),
    users ? prisma.user.findMany({ where: { createdAt: T(now, from) }, select: { createdAt: true }, take: CAP }) : Promise.resolve([]),
  ]);
  const sums = P.tally(fb, (r) => r.createdAt, buckets, (r) => r.rating);
  const counts = P.tally(fb, (r) => r.createdAt, buckets);
  const out = [];
  if (users) out.push(metric('users', 'New users', 'count', P.tally(newUsers, (r) => r.createdAt, buckets)));
  out.push(
    metric('events', 'Events held', 'count', P.tally(events, (r) => r.startsAt, buckets)),
    metric('registrations', 'Registrations', 'count', P.tally(regs, (r) => r.createdAt, buckets)),
    metric('attended', 'Attendance (checked in)', 'count', P.tally(present, (r) => r.checkedInAt || r.createdAt, buckets)),
    metric('certificates', 'Certificates issued', 'count', P.tally(certs, (r) => r.issuedAt, buckets)),
    metric('revenue', 'Fee income', 'rupees', P.tally(pays, (r) => r.paidAt || r.createdAt, buckets, (r) => r.amount / 100)),
    metric('rating', 'Average rating', 'rating', P.averages(sums, counts), { average: true }),
  );
  return out;
}

const word = (g) => P.GRANULARITIES[g].name;

// Plain-language reading of the numbers, for every role.
function insights(gran, metrics) {
  const out = [];
  const pick = (k) => metrics.find((m) => m.key === k);
  for (const m of metrics) {
    if (m.unit === 'rating') continue;
    if (m.change !== null && Math.abs(m.change) >= 1 && m.previous !== null) out.push(`${m.label}: ${m.change > 0 ? 'up' : 'down'} ${Math.abs(m.change)}% compared with the previous ${word(gran)} (${m.current} against ${m.previous}).`);
  }
  const a = pick('attended'); const r = pick('registrations');
  if (a && r && r.total > 0) out.push(`Over the ${P.GRANULARITIES[gran].span.toLowerCase()}, ${a.total} check-ins from ${r.total} registrations.`);
  const best = metrics.find((m) => m.bestIndex !== null && m.unit === 'count' && m.total > 0);
  if (best) out.push(`Your busiest ${word(gran)} for "${best.label.toLowerCase()}" had ${best.series[best.bestIndex]}.`);
  if (out.length === 0) out.push(`Not much activity in the ${P.GRANULARITIES[gran].span.toLowerCase()} yet. As things happen, trends and comparisons appear here.`);
  return out.slice(0, 6);
}

// Pie chart data for the same period. Same scoping as the numbers above: own figures only, or the whole platform for admins.
const pie = (key, title, data) => ({ key, title, data });
async function pies(user, from, now) {
  const since = { createdAt: T(now, from) };
  const regSelect = { event: { select: { category: true, title: true, endsAt: true } }, attendance: { select: { status: true } }, user: { select: { department: true } } };
  const asOutcome = (rows) => P.outcome(rows.map((r) => ({ endsAt: r.event.endsAt, status: r.attendance ? r.attendance.status : null })), now);

  if (user.role === 'ADMIN') {
    const [regs, roles, events] = await Promise.all([
      prisma.registration.findMany({ where: { status: 'REGISTERED', ...since }, select: regSelect, take: CAP }),
      prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
      prisma.event.findMany({ where: { status: 'PUBLISHED', startsAt: T(now, from) }, select: { category: true }, take: CAP }),
    ]);
    return [
      pie('outcome', 'Registration outcomes', asOutcome(regs)),
      pie('events', 'Events by category', P.share(events.map((e) => e.category))),
      pie('departments', 'Registrations by student department', P.share(regs.map((r) => r.user.department))),
      pie('roles', 'Users by role (all time)', roles.map((r) => ({ label: r.role.charAt(0) + r.role.slice(1).toLowerCase(), count: r._count._all })).filter((r) => r.count > 0)),
    ];
  }
  if (user.role === 'ORGANIZER') {
    const regs = await prisma.registration.findMany({ where: { status: 'REGISTERED', event: { organizerId: user.id }, ...since }, select: regSelect, take: CAP });
    return [
      pie('outcome', 'Registration outcomes', asOutcome(regs)),
      pie('events', 'Registrations by event', P.share(regs.map((r) => r.event.title))),
      pie('departments', 'Attendees by department', P.share(regs.map((r) => r.user.department))),
      pie('categories', 'Registrations by category', P.share(regs.map((r) => r.event.category))),
    ];
  }
  const regs = await prisma.registration.findMany({ where: { userId: user.id, status: 'REGISTERED', ...since }, select: regSelect, take: CAP });
  return [
    pie('outcome', 'My registration outcomes', asOutcome(regs)),
    pie('categories', 'Events by category', P.share(regs.map((r) => r.event.category))),
  ];
}

// GET /api/progress?granularity=daily|weekly|monthly|yearly - the signed-in person's own progress, whatever their role
const progress = asyncHandler(async (req, res) => {
  const gran = String(req.query.granularity || 'weekly').toLowerCase();
  if (!P.GRANULARITIES[gran]) throw new HttpError(400, 'granularity must be daily, weekly, monthly or yearly');
  const now = new Date();
  const buckets = P.makeBuckets(gran, now);
  const from = buckets[0].start;
  let metrics; let audience;
  if (req.user.role === 'ADMIN') { metrics = await eventMetrics({}, buckets, from, now, { users: true }); audience = 'platform'; }
  else if (req.user.role === 'ORGANIZER') { metrics = await eventMetrics({ organizerId: req.user.id }, buckets, from, now); audience = 'organiser'; }
  else { metrics = await studentMetrics(req.user, buckets, from, now); audience = 'student'; }

  const result = { granularity: gran, span: P.GRANULARITIES[gran].span, unit: word(gran), audience, labels: buckets.map((b) => b.label), metrics, insights: insights(gran, metrics), pies: await pies(req.user, from, now) };
  if (audience === 'student') {
    const a = metrics.find((m) => m.key === 'attended');
    result.streak = { periods: P.streak(a.series), unit: word(gran) };
  }
  res.json(result);
});

module.exports = { progress, insights };
