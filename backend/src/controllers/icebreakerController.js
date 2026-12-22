const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const I = require('../utils/icebreakers');

// GET /api/icebreakers/event/:eventId -> conversation starters and a "find someone who" card for a student with a seat
const forEvent = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, title: true, category: true, description: true, status: true, endsAt: true, mode: true } });
  if (!event) throw new HttpError(404, 'Event not found');
  const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId: req.user.id } }, select: { status: true } });
  if (!reg || reg.status !== 'REGISTERED' || event.status !== 'PUBLISHED' || new Date(event.endsAt) < new Date()) return res.json({ allowed: false });
  res.json({ allowed: true, ...I.buildCard({ event, userId: req.user.id }) });
});

module.exports = { forEvent };
