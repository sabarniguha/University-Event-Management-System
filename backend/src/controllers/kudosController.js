const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const { shortName } = require('../utils/rewards');
const K = require('../utils/kudos');

const loadEvent = async (id) => {
  const e = await prisma.event.findUnique({ where: { id }, select: { id: true, title: true, status: true, startsAt: true, organizerId: true, organizer: { select: { name: true } } } });
  if (!e) throw new HttpError(404, 'Event not found');
  return e;
};
const attendedBy = async (eventId, userId) => Boolean(await prisma.registration.findFirst({ where: { eventId, userId, attendance: { status: 'PRESENT' } }, select: { id: true } }));

// GET /api/kudos/event/:eventId -> who I can thank here, and the thanks I already sent
const forEvent = asyncHandler(async (req, res) => {
  const event = await loadEvent(parseId(req.params.eventId, 'event id'));
  const iAttended = await attendedBy(event.id, req.user.id);
  const open = event.status === 'PUBLISHED' && new Date(event.startsAt) <= new Date();
  if (!iAttended || !open) return res.json({ allowed: false, people: [], sent: [], max: K.MAX_PER_EVENT });
  const [others, sent] = await Promise.all([
    prisma.registration.findMany({ where: { eventId: event.id, userId: { not: req.user.id }, attendance: { status: 'PRESENT' } }, select: { user: { select: { id: true, name: true } } }, take: 200 }),
    prisma.kudos.findMany({ where: { eventId: event.id, fromId: req.user.id }, select: { toId: true, message: true } }),
  ]);
  const people = [{ id: event.organizerId, name: `${shortName(event.organizer.name)} (organiser)` }];
  others.forEach((r) => { if (r.user.id !== event.organizerId) people.push({ id: r.user.id, name: shortName(r.user.name) }); });
  res.json({ allowed: true, people, sent: sent.map((k) => k.toId), max: K.MAX_PER_EVENT });
});

// POST /api/kudos { eventId, toUserId, message }
const give = asyncHandler(async (req, res) => {
  const eventId = parseId(req.body.eventId, 'event id');
  const toId = parseId(req.body.toUserId, 'user id');
  const m = K.parseMessage(req.body.message);
  if (m.error) throw new HttpError(400, m.error);
  const event = await loadEvent(eventId);
  const [iAttended, targetAttended, sentSoFar, already] = await Promise.all([
    attendedBy(eventId, req.user.id), attendedBy(eventId, toId),
    prisma.kudos.count({ where: { eventId, fromId: req.user.id } }),
    prisma.kudos.findUnique({ where: { eventId_fromId_toId: { eventId, fromId: req.user.id, toId } }, select: { id: true } }),
  ]);
  const p = K.problem({ event, fromId: req.user.id, toId, iAttended, targetIsOrganiser: toId === event.organizerId, targetAttended, sentSoFar, already: Boolean(already) });
  if (p) throw new HttpError(409, p);
  await prisma.kudos.create({ data: { eventId, fromId: req.user.id, toId, message: m.message } });
  await notify(prisma, toId, { title: 'You got a thank-you', message: `${shortName(req.user.name)} thanked you at ${event.title}: "${m.message}"`, link: '/student/kudos', type: 'GENERAL', refKey: `kudos:${eventId}:${req.user.id}:${toId}` });
  res.status(201).json({ sent: true });
});

// GET /api/kudos/me -> thank-yous I received
const mine = asyncHandler(async (req, res) => {
  const rows = await prisma.kudos.findMany({ where: { toId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 100, include: { from: { select: { name: true } }, event: { select: { id: true, title: true } } } });
  res.json({ total: rows.length, kudos: rows.map((k) => ({ id: k.id, from: shortName(k.from.name), message: k.message, event: k.event, createdAt: k.createdAt })) });
});

module.exports = { forEvent, give, mine };
