const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const { shortName } = require('../utils/rewards');

const MAX_PER_EVENT = 10;
const bodySchema = z.object({ email: z.string().trim().toLowerCase().email('Enter their college email').max(200) });

const isGoing = async (eventId, userId) => {
  const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId } }, select: { status: true } });
  return Boolean(reg && reg.status === 'REGISTERED');
};

// GET /api/invites/event/:eventId  (students)
//  sent     : people I invited, and whether each is now going
//  received : people who invited me (only while I am not going myself)
const forEvent = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, status: true, startsAt: true } });
  if (!event || event.status !== 'PUBLISHED') throw new HttpError(404, 'Event not found');
  const me = req.user.id;
  const [going, sentRows, recvRows] = await Promise.all([
    isGoing(eventId, me),
    prisma.eventInvite.findMany({ where: { eventId, inviterId: me }, orderBy: { createdAt: 'desc' }, take: MAX_PER_EVENT }),
    prisma.eventInvite.findMany({ where: { eventId, inviteeId: me }, orderBy: { createdAt: 'desc' }, take: 20 }),
  ]);
  const ids = [...new Set([...sentRows.map((r) => r.inviteeId), ...recvRows.map((r) => r.inviterId)])];
  const [users, regs] = ids.length === 0 ? [[], []] : await Promise.all([
    prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }),
    prisma.registration.findMany({ where: { eventId, userId: { in: ids }, status: 'REGISTERED' }, select: { userId: true } }),
  ]);
  const name = new Map(users.map((u) => [u.id, u.name]));
  const goingIds = new Set(regs.map((r) => r.userId));
  res.json({
    registered: going, upcoming: new Date(event.startsAt) > new Date(), remaining: Math.max(0, MAX_PER_EVENT - sentRows.length),
    sent: sentRows.map((r) => ({ id: r.id, name: shortName(name.get(r.inviteeId) || 'Student'), going: goingIds.has(r.inviteeId) })),
    received: going ? [] : recvRows.map((r) => ({ id: r.id, from: shortName(name.get(r.inviterId) || 'A friend'), fromGoing: goingIds.has(r.inviterId) })),
  });
});

// POST /api/invites/event/:eventId  { email }  - invite a friend. The answer is the same whether or not the email belongs to a student,
// so this cannot be used to find out who has an account.
const invite = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const { email } = bodySchema.parse(req.body);
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, title: true, status: true, startsAt: true } });
  if (!event || event.status !== 'PUBLISHED') throw new HttpError(404, 'Event not found');
  if (new Date(event.startsAt) <= new Date()) throw new HttpError(400, 'This event has already started');
  if (!(await isGoing(eventId, req.user.id))) throw new HttpError(403, 'Register for the event first, then invite your friends');
  if (email === String(req.user.email || '').toLowerCase()) throw new HttpError(400, 'That is your own email');
  const sent = await prisma.eventInvite.count({ where: { eventId, inviterId: req.user.id } });
  if (sent >= MAX_PER_EVENT) throw new HttpError(400, `You can invite up to ${MAX_PER_EVENT} friends to one event`);

  const friend = await prisma.user.findFirst({ where: { email, role: 'STUDENT', isActive: true }, select: { id: true } });
  if (friend && friend.id !== req.user.id && !(await isGoing(eventId, friend.id))) {
    const existing = await prisma.eventInvite.findUnique({ where: { eventId_inviterId_inviteeId: { eventId, inviterId: req.user.id, inviteeId: friend.id } }, select: { id: true } });
    if (!existing) {
      await prisma.eventInvite.create({ data: { eventId, inviterId: req.user.id, inviteeId: friend.id } });
      await notify(prisma, [friend.id], {
        title: `${shortName(req.user.name)} invited you`, message: `Join ${shortName(req.user.name)} at ${event.title}. Tap to see the event and register.`,
        link: `/events/${eventId}`, type: 'EVENT', refKey: `invite:${eventId}:${req.user.id}:${friend.id}`,
      });
    }
  }
  res.status(201).json({ ok: true, message: 'If that email belongs to a student who has not registered yet, we sent them your invite.' });
});

module.exports = { forEvent, invite };
