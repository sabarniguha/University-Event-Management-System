const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');

// GET /api/event-updates/event/:eventId  (public, published events only) - newest first
const list = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, status: true } });
  if (!event || event.status !== 'PUBLISHED') throw new HttpError(404, 'Event not found');
  const rows = await prisma.eventUpdate.findMany({ where: { eventId }, orderBy: { createdAt: 'desc' }, take: 30 });
  res.json({ updates: rows.map((u) => ({ id: u.id, subject: u.subject, message: u.message, author: u.authorName, createdAt: u.createdAt })) });
});

module.exports = { list };
