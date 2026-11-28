const prisma = require('./prismaClient');

const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();

// Events at the same venue (ignoring case and extra spaces) whose time overlaps [startsAt, endsAt).
// Only published events and ones waiting for approval count; drafts, rejected and cancelled ones do not.
async function findClashes({ venue, startsAt, endsAt, excludeId }) {
  const v = norm(venue);
  if (v.length < 2 || !(startsAt < endsAt)) return [];
  const candidates = await prisma.event.findMany({
    where: {
      status: { in: ['PUBLISHED', 'PENDING_APPROVAL'] },
      startsAt: { lt: endsAt }, endsAt: { gt: startsAt },
      venue: { equals: String(venue).trim(), mode: 'insensitive' },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    orderBy: { startsAt: 'asc' }, take: 5,
    select: { id: true, title: true, venue: true, startsAt: true, endsAt: true, status: true, mode: true, organizer: { select: { name: true } } },
  });
  // The database match is case-insensitive; this also folds repeated spaces so "Hall  A" equals "hall a".
  return candidates.filter((e) => norm(e.venue) === v && e.mode !== 'ONLINE');
}

module.exports = { findClashes, norm };
