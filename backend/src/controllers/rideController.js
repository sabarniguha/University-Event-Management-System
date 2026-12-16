const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const { audit } = require('../utils/audit');
const Ride = require('../utils/rides');

const postSchema = z.object({
  kind: z.enum(Ride.KINDS),
  fromPlace: z.string().trim().min(3, 'Say where you are leaving from').max(100),
  departAt: z.coerce.date(),
  seats: z.coerce.number().int().min(1).max(8).default(1),
  note: z.string().trim().max(200).optional().or(z.literal('')),
});
const requestSchema = z.object({ message: z.string().trim().max(200).optional().or(z.literal('')) });
const answerSchema = z.object({ action: z.enum(['accept', 'decline']) });

const rideInclude = {
  user: { select: { name: true, department: true, phone: true, email: true } },
  requests: { include: { user: { select: { name: true, department: true, phone: true, email: true } } } },
};

// Only students who hold a confirmed seat for the event take part.
async function member(userId, eventId) {
  const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId } }, select: { status: true } });
  return Boolean(reg && reg.status === 'REGISTERED');
}

// GET /api/rides/event/:eventId -> { allowed, rides }
const list = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  if (!(await member(req.user.id, eventId))) return res.json({ allowed: false, rides: [] });
  const rows = await prisma.eventRide.findMany({ where: { eventId, status: { in: ['OPEN', 'FULL'] } }, include: rideInclude, orderBy: { departAt: 'asc' }, take: 100 });
  const rides = rows.map((r) => Ride.shape(r, req.user.id)).filter((r) => r.status !== 'PAST' || r.mine);
  res.json({ allowed: true, rides });
});

// POST /api/rides/event/:eventId  - offer a lift or ask for one.
const post = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const b = postSchema.parse(req.body);
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, status: true, endsAt: true } });
  if (!event) throw new HttpError(404, 'Event not found');
  if (!(await member(req.user.id, eventId))) throw new HttpError(403, 'Only students registered for this event can use ride share.');
  const p = Ride.postProblem({ event, departAt: b.departAt });
  if (p) throw new HttpError(400, p);
  const active = await prisma.eventRide.count({ where: { eventId, userId: req.user.id, status: { in: ['OPEN', 'FULL'] } } });
  if (active >= 3) throw new HttpError(429, 'You already have 3 active posts for this event.');
  const seats = b.kind === 'WANT' ? 1 : b.seats;
  const ride = await prisma.eventRide.create({ data: { eventId, userId: req.user.id, kind: b.kind, fromPlace: Ride.clean(b.fromPlace), departAt: b.departAt, seats, note: Ride.clean(b.note) || null }, include: rideInclude });
  res.status(201).json({ ride: Ride.shape(ride, req.user.id) });
});

// POST /api/rides/:id/request  - take a seat in someone's ride (OFFER) or offer a lift to someone who needs one (WANT).
const request = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'ride id');
  const b = requestSchema.parse(req.body);
  const ride = await prisma.eventRide.findUnique({ where: { id }, include: { requests: true, event: { select: { title: true } } } });
  if (!ride || ride.status !== 'OPEN') throw new HttpError(404, 'This ride is no longer open.');
  if (new Date(ride.departAt) < new Date()) throw new HttpError(409, 'This ride has already left.');
  if (ride.userId === req.user.id) throw new HttpError(409, 'This is your own post.');
  if (!(await member(req.user.id, ride.eventId))) throw new HttpError(403, 'Only students registered for this event can use ride share.');
  if (ride.requests.some((r) => r.userId === req.user.id)) throw new HttpError(409, 'You already answered this post.');
  if (Ride.seatsTaken(ride) >= ride.seats) throw new HttpError(409, 'No seats left.');
  const row = await prisma.eventRideRequest.create({ data: { rideId: id, userId: req.user.id, message: Ride.clean(b.message) || null } });
  await notify(prisma, [ride.userId], {
    title: ride.kind === 'OFFER' ? 'Someone wants a seat in your ride' : 'Someone can give you a lift',
    message: `${req.user.name} answered your ride post for "${ride.event.title}". Open the event to accept or decline.`,
    link: `/events/${ride.eventId}`, type: 'GENERAL', refKey: `ride:${row.id}:request`,
  });
  res.status(201).json({ request: { id: row.id, status: row.status } });
});

// PATCH /api/rides/requests/:id { action }  (the person who posted)
const answer = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'request id');
  const { action } = answerSchema.parse(req.body);
  const rr = await prisma.eventRideRequest.findUnique({ where: { id }, include: { ride: { include: { requests: true, event: { select: { title: true } } } } } });
  if (!rr || rr.ride.userId !== req.user.id) throw new HttpError(404, 'Request not found');
  if (rr.status !== 'PENDING') throw new HttpError(409, 'You already answered this request.');
  if (action === 'decline') {
    await prisma.eventRideRequest.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'DECLINED', respondedAt: new Date() } });
    await notify(prisma, [rr.userId], { title: 'Ride request declined', message: `${req.user.name} could not take you for "${rr.ride.event.title}".`, link: `/events/${rr.ride.eventId}`, type: 'GENERAL', refKey: `ride:${id}:declined` });
    return res.json({ status: 'DECLINED' });
  }
  await prisma.$transaction(async (tx) => {
    const ride = await tx.eventRide.findUnique({ where: { id: rr.rideId }, include: { requests: true } });
    if (!ride || ride.status !== 'OPEN') throw new HttpError(409, 'This post is closed.');
    if (new Date(ride.departAt) < new Date()) throw new HttpError(409, 'This ride has already left.');
    if (Ride.seatsTaken(ride) >= ride.seats) throw new HttpError(409, 'No seats left.');
    const done = await tx.eventRideRequest.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'ACCEPTED', respondedAt: new Date() } });
    if (done.count === 0) throw new HttpError(409, 'You already answered this request.');
    if (Ride.seatsTaken(ride) + 1 >= ride.seats) await tx.eventRide.update({ where: { id: ride.id }, data: { status: 'FULL' } });
  }, { isolationLevel: 'Serializable' });
  await notify(prisma, [rr.userId], { title: 'Ride confirmed', message: `${req.user.name} accepted you for "${rr.ride.event.title}". Open the event to see their contact details.`, link: `/events/${rr.ride.eventId}`, type: 'GENERAL', refKey: `ride:${id}:accepted` });
  await audit(req, 'ride.accept', 'EventRideRequest', id);
  res.json({ status: 'ACCEPTED' });
});

// DELETE /api/rides/requests/:id  (the person who answered) - back out; frees the seat.
const withdrawRequest = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'request id');
  const rr = await prisma.eventRideRequest.findUnique({ where: { id }, include: { ride: { include: { event: { select: { title: true } } } } } });
  if (!rr || rr.userId !== req.user.id) throw new HttpError(404, 'Request not found');
  if (!['PENDING', 'ACCEPTED'].includes(rr.status)) throw new HttpError(409, 'Nothing to withdraw.');
  await prisma.eventRideRequest.update({ where: { id }, data: { status: 'CANCELLED', respondedAt: new Date() } });
  if (rr.status === 'ACCEPTED') {
    await prisma.eventRide.updateMany({ where: { id: rr.rideId, status: 'FULL' }, data: { status: 'OPEN' } });
    await notify(prisma, [rr.ride.userId], { title: 'A rider backed out', message: `${req.user.name} can no longer join your ride for "${rr.ride.event.title}". The seat is free again.`, link: `/events/${rr.ride.eventId}`, type: 'GENERAL', refKey: `ride:${id}:withdrawn` });
  }
  res.json({ status: 'CANCELLED' });
});

// DELETE /api/rides/:id  (the person who posted) - cancel the whole post and tell everyone matched or waiting.
const cancelPost = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'ride id');
  const ride = await prisma.eventRide.findUnique({ where: { id }, include: { requests: true, event: { select: { title: true } } } });
  if (!ride || ride.userId !== req.user.id) throw new HttpError(404, 'Post not found');
  if (ride.status === 'CANCELLED') throw new HttpError(409, 'Already cancelled.');
  await prisma.eventRide.update({ where: { id }, data: { status: 'CANCELLED' } });
  const people = ride.requests.filter((r) => ['PENDING', 'ACCEPTED'].includes(r.status)).map((r) => r.userId);
  await notify(prisma, people, { title: 'A ride was cancelled', message: `${req.user.name} cancelled their ride post for "${ride.event.title}".`, link: `/events/${ride.eventId}`, type: 'GENERAL', refKey: `ride:${id}:cancelled` });
  res.json({ status: 'CANCELLED' });
});

module.exports = { list, post, request, answer, withdrawRequest, cancelPost };
