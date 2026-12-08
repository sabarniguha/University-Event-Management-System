const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const { canManageEvent } = require('../utils/access');
const { notify } = require('../utils/notify');
const { audit } = require('../utils/audit');
const I = require('../utils/ideas');

const createSchema = z.object({
  title: z.string().trim().min(4, 'Give your idea a short title').max(100),
  description: z.string().trim().min(10, 'Tell us a little more (at least 10 characters)').max(1000),
  category: z.string().trim().max(40).optional().or(z.literal('')),
});
const respondSchema = z.object({
  status: z.enum(['PLANNED', 'DONE', 'DECLINED', 'OPEN']),
  note: z.string().trim().max(300).optional(),
  eventId: z.number().int().positive().optional().nullable(),
});
const include = { user: { select: { name: true } }, event: { select: { id: true, title: true } }, _count: { select: { votes: true } } };

// GET /api/ideas?sort=top|new  (everyone signed in)
const list = asyncHandler(async (req, res) => {
  const rows = await prisma.eventIdea.findMany({ include, orderBy: { createdAt: 'desc' }, take: 300 });
  const mine = await prisma.eventIdeaVote.findMany({ where: { userId: req.user.id, ideaId: { in: rows.map((r) => r.id) } }, select: { ideaId: true } });
  const voted = new Set(mine.map((v) => v.ideaId));
  let ideas = rows.map((r) => I.shape(r, req.user.id, voted));
  if (req.query.sort !== 'new') ideas = ideas.sort(I.byDemand);
  res.json({ ideas });
});

// POST /api/ideas  (students) - the author's own vote is counted from the start.
const create = asyncHandler(async (req, res) => {
  const b = createSchema.parse(req.body);
  const today = await prisma.eventIdea.count({ where: { userId: req.user.id, createdAt: { gt: new Date(Date.now() - 24 * 3600 * 1000) } } });
  if (today >= 5) throw new HttpError(429, 'You can share up to 5 ideas a day. Please try again tomorrow.');
  const idea = await prisma.eventIdea.create({ data: { userId: req.user.id, title: I.clean(b.title), description: I.clean(b.description), category: I.clean(b.category) || null, votes: { create: { userId: req.user.id } } }, include });
  res.status(201).json({ idea: I.shape(idea, req.user.id, new Set([idea.id])) });
});

// POST /api/ideas/:id/vote  (students) - toggles my vote on an open idea.
const vote = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'idea id');
  const idea = await prisma.eventIdea.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!idea) throw new HttpError(404, 'Idea not found');
  if (idea.status !== 'OPEN') throw new HttpError(409, 'This idea is no longer open for votes');
  const where = { ideaId_userId: { ideaId: id, userId: req.user.id } };
  const existing = await prisma.eventIdeaVote.findUnique({ where });
  if (existing) await prisma.eventIdeaVote.delete({ where }); else await prisma.eventIdeaVote.create({ data: { ideaId: id, userId: req.user.id } });
  const votes = await prisma.eventIdeaVote.count({ where: { ideaId: id } });
  res.json({ voted: !existing, votes });
});

// PATCH /api/ideas/:id  (organisers and admins) - pick it up, mark it done (optionally linking the event), or decline it.
// Everyone who voted is told.
const respond = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'idea id');
  const b = respondSchema.parse(req.body);
  const idea = await prisma.eventIdea.findUnique({ where: { id }, select: { id: true, title: true, userId: true, status: true } });
  if (!idea) throw new HttpError(404, 'Idea not found');
  let eventId = null;
  if (b.eventId) {
    const ev = await prisma.event.findUnique({ where: { id: b.eventId }, select: { id: true, organizerId: true } });
    if (!ev) throw new HttpError(404, 'Event not found');
    if (!canManageEvent(req.user, ev)) throw new HttpError(403, 'You can only link an event you manage');
    eventId = ev.id;
  }
  const data = { status: b.status, responseNote: I.clean(b.note) || null, respondedById: req.user.id, eventId: b.status === 'OPEN' ? null : eventId };
  const row = await prisma.eventIdea.update({ where: { id }, data, include });
  await audit(req, 'idea.respond', 'EventIdea', id, { status: b.status });
  if (b.status !== idea.status && b.status !== 'OPEN') {
    const voters = await prisma.eventIdeaVote.findMany({ where: { ideaId: id }, select: { userId: true }, take: 2000 });
    const text = { PLANNED: 'is being planned', DONE: 'has become a real event', DECLINED: 'was not taken up this time' }[b.status];
    await notify(prisma, [...voters.map((v) => v.userId), idea.userId], { title: 'Your event idea', message: `"${idea.title}" ${text}.${data.responseNote ? ' ' + data.responseNote : ''}`, link: row.event ? `/events/${row.event.id}` : '/student/ideas', type: 'EVENT', refKey: `idea:${id}:${b.status}` });
  }
  res.json({ idea: I.shape(row, req.user.id, new Set()) });
});

// DELETE /api/ideas/:id  (the author while it is still open and unanswered, or an admin)
const remove = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'idea id');
  const idea = await prisma.eventIdea.findUnique({ where: { id }, select: { id: true, userId: true, status: true } });
  if (!idea) throw new HttpError(404, 'Idea not found');
  const admin = req.user.role === 'ADMIN';
  if (!admin && !(idea.userId === req.user.id && idea.status === 'OPEN')) throw new HttpError(403, 'You can only remove your own open idea');
  await prisma.eventIdea.delete({ where: { id } });
  if (admin) await audit(req, 'idea.delete', 'EventIdea', id);
  res.json({ message: 'Idea removed' });
});

module.exports = { list, create, vote, respond, remove };
