const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { canManageEvent, loadManagedEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const { audit } = require('../utils/audit');
const { tallyVotes } = require('../utils/polls');

const MAX_POLLS = 15;
const clean = (s) => String(s || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const createSchema = z.object({
  question: z.string().trim().min(3, 'Write the question').max(200),
  options: z.array(z.string().trim().min(1).max(80)).min(2, 'Give at least 2 options').max(6, 'At most 6 options'),
});
const voteSchema = z.object({ choice: z.number().int().min(0).max(5) });

// Polls are answered by students holding a seat (registered) in the event.
const isVoter = async (user, eventId) => {
  if (!user || user.role !== 'STUDENT') return false;
  const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId: user.id } }, select: { status: true } });
  return Boolean(reg && reg.status === 'REGISTERED');
};

// GET /api/polls/event/:eventId  (public for published events). Results are shown to managers, to people who already voted,
// and to everyone once a poll is closed; an open poll hides its numbers from people who have not voted yet.
const list = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, status: true, organizerId: true } });
  if (!event) throw new HttpError(404, 'Event not found');
  const manage = req.user ? canManageEvent(req.user, event) : false;
  if (event.status !== 'PUBLISHED' && !manage) throw new HttpError(404, 'Event not found');
  const [polls, canVote] = await Promise.all([
    prisma.eventPoll.findMany({ where: { eventId }, orderBy: { createdAt: 'desc' }, take: MAX_POLLS, include: { votes: { select: { userId: true, choice: true } } } }),
    isVoter(req.user, eventId),
  ]);
  res.json({
    canManage: manage, canVote,
    polls: polls.map((p) => {
      const mine = req.user ? p.votes.find((v) => v.userId === req.user.id) : null;
      const showResults = manage || !p.open || Boolean(mine);
      return {
        id: p.id, question: p.question, open: p.open, createdAt: p.createdAt, totalVotes: p.votes.length, myChoice: mine ? mine.choice : null,
        options: showResults ? tallyVotes(p.options, p.votes) : p.options.map((label) => ({ label })), showResults,
      };
    }),
  });
});

// POST /api/polls/event/:eventId  { question, options }  (organiser / co-organiser / admin)
const create = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  if (event.status !== 'PUBLISHED') throw new HttpError(400, 'Polls are for published events');
  if (new Date(event.endsAt) < new Date(Date.now() - 24 * 3600000)) throw new HttpError(400, 'This event ended more than a day ago');
  const body = createSchema.parse(req.body);
  const options = body.options.map(clean).filter(Boolean);
  if (new Set(options.map((o) => o.toLowerCase())).size !== options.length || options.length < 2) throw new HttpError(400, 'Each option must be different');
  if ((await prisma.eventPoll.count({ where: { eventId } })) >= MAX_POLLS) throw new HttpError(400, `One event can have at most ${MAX_POLLS} polls`);
  const poll = await prisma.eventPoll.create({ data: { eventId, question: clean(body.question), options, authorName: req.user.name || 'Organiser' } });
  const regs = await prisma.registration.findMany({ where: { eventId, status: 'REGISTERED' }, select: { userId: true }, take: 10000 });
  await notify(prisma, regs.map((r) => r.userId), { title: `${event.title}: new poll`, message: poll.question, link: `/events/${eventId}`, type: 'EVENT', refKey: `poll:${poll.id}` });
  await audit(req, 'event.poll_create', 'Event', eventId, { pollId: poll.id });
  res.status(201).json({ id: poll.id });
});

// POST /api/polls/:id/vote  { choice }  (registered student; one vote, final)
const vote = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'poll id');
  const { choice } = voteSchema.parse(req.body);
  const poll = await prisma.eventPoll.findUnique({ where: { id }, include: { event: { select: { id: true, status: true } } } });
  if (!poll || poll.event.status !== 'PUBLISHED') throw new HttpError(404, 'Poll not found');
  if (!poll.open) throw new HttpError(400, 'This poll is closed');
  if (choice >= poll.options.length) throw new HttpError(400, 'Pick one of the options');
  if (!(await isVoter(req.user, poll.eventId))) throw new HttpError(403, 'Only students registered for this event can vote');
  try {
    await prisma.eventPollVote.create({ data: { pollId: id, userId: req.user.id, choice } });
  } catch (e) {
    if (e && e.code === 'P2002') throw new HttpError(409, 'You have already voted in this poll');
    throw e;
  }
  res.status(201).json({ ok: true });
});

// PATCH /api/polls/:id  { open: boolean }  (managers) - close or reopen
const setOpen = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'poll id');
  const { open } = z.object({ open: z.boolean() }).parse(req.body);
  const poll = await prisma.eventPoll.findUnique({ where: { id } });
  if (!poll) throw new HttpError(404, 'Poll not found');
  await loadManagedEvent(poll.eventId, req.user);
  await prisma.eventPoll.update({ where: { id }, data: { open, closedAt: open ? null : new Date() } });
  res.json({ open });
});

// DELETE /api/polls/:id  (managers)
const remove = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'poll id');
  const poll = await prisma.eventPoll.findUnique({ where: { id } });
  if (!poll) throw new HttpError(404, 'Poll not found');
  await loadManagedEvent(poll.eventId, req.user);
  await prisma.eventPoll.delete({ where: { id } });
  await audit(req, 'event.poll_remove', 'Event', poll.eventId, { pollId: id });
  res.json({ ok: true });
});

module.exports = { list, create, vote, setOpen, remove };
