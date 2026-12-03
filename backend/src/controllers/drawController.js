const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { canManageEvent, loadManagedEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const { audit } = require('../utils/audit');
const { shortName } = require('../utils/rewards');
const { pickWinner, shuffled } = require('../utils/draw');

const MAX_DRAWS = 25;
const clean = (s) => String(s || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();

// Students who were marked present and have not won a prize at this event yet.
async function eligible(eventId) {
  const [present, won] = await Promise.all([
    prisma.registration.findMany({
      where: { eventId, attendance: { is: { status: 'PRESENT' } }, user: { isActive: true, role: 'STUDENT' } },
      select: { user: { select: { id: true, name: true } } }, take: 5000,
    }),
    prisma.eventDraw.findMany({ where: { eventId }, select: { winnerId: true } }),
  ]);
  const taken = new Set(won.map((w) => w.winnerId));
  return present.map((r) => r.user).filter((u) => !taken.has(u.id));
}

// GET /api/draws/event/:eventId  (public for published events)
const list = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, status: true, organizerId: true } });
  if (!event) throw new HttpError(404, 'Event not found');
  const manage = req.user ? canManageEvent(req.user, event) : false;
  if (event.status !== 'PUBLISHED' && !manage) throw new HttpError(404, 'Event not found');
  const draws = await prisma.eventDraw.findMany({ where: { eventId }, orderBy: { createdAt: 'desc' }, take: MAX_DRAWS });
  res.json({
    canManage: manage,
    eligible: manage ? (await eligible(eventId)).length : null,
    draws: draws.map((d) => ({ id: d.id, prize: d.prize, winner: shortName(d.winnerName), isMe: Boolean(req.user && req.user.id === d.winnerId), createdAt: d.createdAt })),
  });
});

// POST /api/draws/event/:eventId  { prize }  - draw one winner from the people present who have not won yet
const draw = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  if (event.status !== 'PUBLISHED') throw new HttpError(400, 'Lucky draws are for published events');
  const { prize } = z.object({ prize: z.string().trim().min(2, 'Name the prize').max(80) }).parse(req.body);
  if ((await prisma.eventDraw.count({ where: { eventId } })) >= MAX_DRAWS) throw new HttpError(400, `One event can have at most ${MAX_DRAWS} draws`);
  const pool = await eligible(eventId);
  if (pool.length === 0) throw new HttpError(400, 'No one is eligible yet. Students must be marked present, and each can win once per event.');
  const winnerId = pickWinner(pool.map((p) => p.id)); // pick once
  const winner = pool.find((u) => u.id === winnerId);
  const row = await prisma.eventDraw.create({ data: { eventId, prize: clean(prize), winnerId: winner.id, winnerName: winner.name, drawnByName: req.user.name || 'Organiser' } });
  await notify(prisma, [winner.id], { title: 'You won a prize!', message: `You won "${row.prize}" in the lucky draw at ${event.title}. Show this to the organiser.`, link: `/events/${eventId}`, type: 'EVENT', refKey: `draw:${row.id}` });
  await audit(req, 'event.draw', 'Event', eventId, { drawId: row.id });
  res.status(201).json({
    draw: { id: row.id, prize: row.prize, winner: winner.name, winnerShort: shortName(winner.name) },
    // names to flash past before the reveal, shortened like everywhere else
    reel: shuffled(pool.map((p) => shortName(p.name))), remaining: pool.length - 1,
  });
});

// DELETE /api/draws/:id  - cancel a draw (for example when the winner has left), so the prize can be drawn again
const remove = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'draw id');
  const row = await prisma.eventDraw.findUnique({ where: { id } });
  if (!row) throw new HttpError(404, 'Draw not found');
  await loadManagedEvent(row.eventId, req.user);
  await prisma.eventDraw.delete({ where: { id } });
  await audit(req, 'event.draw_remove', 'Event', row.eventId, { drawId: id });
  res.json({ ok: true });
});

// GET /api/draws/mine  (students) - the prizes I have won, newest first
const mine = asyncHandler(async (req, res) => {
  const rows = await prisma.eventDraw.findMany({
    where: { winnerId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 100,
    select: { id: true, prize: true, createdAt: true, event: { select: { id: true, title: true, startsAt: true } } },
  });
  res.json({ prizes: rows.map((r) => ({ id: r.id, prize: r.prize, wonAt: r.createdAt, eventId: r.event.id, eventTitle: r.event.title })) });
});

module.exports = { list, draw, remove, mine };
