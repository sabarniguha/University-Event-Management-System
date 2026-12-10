const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const C = require('../utils/capsules');

const saveSchema = z.object({ message: z.string().trim().min(3, 'Write a few words to your future self').max(500) });
const withEvent = { event: { select: { id: true, title: true } } };

async function load(req) {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, title: true, status: true, endsAt: true } });
  if (!event) throw new HttpError(404, 'Event not found');
  const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId: req.user.id } }, select: { status: true } });
  return { event, reg };
}

// GET /api/capsules/event/:eventId  - can I write one here, and is one already sealed?
const forEvent = asyncHandler(async (req, res) => {
  const { event, reg } = await load(req);
  const capsule = await prisma.eventCapsule.findUnique({ where: { userId_eventId: { userId: req.user.id, eventId: event.id } }, include: withEvent });
  res.json({ canWrite: C.canWrite(reg, event) && !(capsule && capsule.deliveredAt), capsule: capsule ? C.view(capsule) : null, deliverAt: C.deliverAtFor(event.endsAt) });
});

// PUT /api/capsules/event/:eventId  - seal (or replace) my note
const save = asyncHandler(async (req, res) => {
  const b = saveSchema.parse(req.body);
  const { event, reg } = await load(req);
  if (!C.canWrite(reg, event)) throw new HttpError(403, 'You can seal a time capsule while you hold a seat for an event that has not ended');
  const old = await prisma.eventCapsule.findUnique({ where: { userId_eventId: { userId: req.user.id, eventId: event.id } }, select: { deliveredAt: true } });
  if (old && old.deliveredAt) throw new HttpError(409, 'This capsule has already been delivered');
  const data = { message: C.clean(b.message), deliverAt: C.deliverAtFor(event.endsAt) };
  const capsule = await prisma.eventCapsule.upsert({ where: { userId_eventId: { userId: req.user.id, eventId: event.id } }, create: { userId: req.user.id, eventId: event.id, ...data }, update: data, include: withEvent });
  res.json({ capsule: C.view(capsule) });
});

// DELETE /api/capsules/event/:eventId  - throw away a sealed note
const remove = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  await prisma.eventCapsule.deleteMany({ where: { userId: req.user.id, eventId, deliveredAt: null } });
  res.json({ message: 'Capsule removed' });
});

// GET /api/capsules/mine  - all my capsules: delivered ones show their note, sealed ones only the date
const mine = asyncHandler(async (req, res) => {
  const rows = await prisma.eventCapsule.findMany({ where: { userId: req.user.id }, include: withEvent, orderBy: { deliverAt: 'desc' }, take: 100 });
  res.json({ capsules: rows.map(C.view) });
});

// POST /api/capsules/test-deliver  (admins) { email } - delivers that student's sealed capsules now, to try the feature out.
const { deliverNowFor } = require('../utils/capsuleJob');
const { audit } = require('../utils/audit');
const testDeliver = asyncHandler(async (req, res) => {
  const email = z.string().trim().email().parse(req.body && req.body.email).toLowerCase();
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } });
  if (!user || user.role !== 'STUDENT') throw new HttpError(404, 'No student with that email');
  const r = await deliverNowFor(user.id);
  await audit(req, 'capsule.test_deliver', 'User', user.id, { delivered: r.delivered });
  res.json({ delivered: r.delivered });
});

module.exports = { forEvent, save, remove, mine, testDeliver };
