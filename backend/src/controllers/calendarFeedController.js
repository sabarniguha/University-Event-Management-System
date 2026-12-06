const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { appUrl } = require('../utils/mailer');
const F = require('../utils/calendarFeed');

// GET /api/calendar-feed/link  (students) -> the personal subscribe link
const link = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, passwordHash: true } });
  const token = F.makeToken(user);
  const base = appUrl();
  res.json({ url: `${base}/api/calendar-feed/${token}.ics`, webcal: `${base.replace(/^https?:/, 'webcal:')}/api/calendar-feed/${token}.ics` });
});

// GET /api/calendar-feed/:token.ics  (public, but only with a valid personal link) - events the student is registered for
const feed = asyncHandler(async (req, res) => {
  const parsed = F.parseToken(String(req.params.token).replace(/\.ics$/i, ''));
  if (!parsed) throw new HttpError(404, 'Calendar not found');
  const user = await prisma.user.findUnique({ where: { id: parsed.userId }, select: { id: true, passwordHash: true, isActive: true } });
  if (!user || !user.isActive || !F.verifyToken(parsed, user)) throw new HttpError(404, 'Calendar not found');
  const now = Date.now();
  const events = await prisma.registration.findMany({
    where: { userId: user.id, status: 'REGISTERED', event: { status: 'PUBLISHED', endsAt: { gte: new Date(now - 30 * 86400000) }, startsAt: { lte: new Date(now + 365 * 86400000) } } },
    select: { event: { select: { id: true, title: true, startsAt: true, endsAt: true, venue: true, mode: true } } }, take: 500,
  });
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Cache-Control', 'private, max-age=900');
  res.send(F.feedIcs(events.map((r) => r.event), appUrl()));
});

module.exports = { link, feed };
