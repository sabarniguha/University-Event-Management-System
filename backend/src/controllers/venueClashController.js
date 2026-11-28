const { z } = require('zod');
const asyncHandler = require('../utils/asyncHandler');
const { findClashes } = require('../utils/venueClash');

const query = z.object({
  venue: z.string().trim().min(2).max(160),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  mode: z.enum(['OFFLINE', 'ONLINE', 'HYBRID']).optional(),
  excludeId: z.coerce.number().int().positive().optional(),
});

// GET /api/event-clash?venue=&startsAt=&endsAt=&excludeId=  (organiser / admin)
// Advisory only: it never blocks anything, the form just shows the warning.
const check = asyncHandler(async (req, res) => {
  const q = query.safeParse(req.query);
  if (!q.success || q.data.mode === 'ONLINE') return res.json({ clashes: [] });
  const clashes = await findClashes(q.data);
  res.json({ clashes: clashes.map((e) => ({ id: e.id, title: e.title, venue: e.venue, startsAt: e.startsAt, endsAt: e.endsAt, organizer: e.organizer?.name || '', pending: e.status === 'PENDING_APPROVAL' })) });
});

module.exports = { check };
