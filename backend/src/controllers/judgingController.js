const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { loadManagedEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const { audit } = require('../utils/audit');
const J = require('../utils/judging');

const MAX_JUDGES = 20;

// Who can be scored: teams for team events, registered students otherwise.
async function loadEntries(event) {
  if ((event.teamMax || 1) > 1) {
    const teams = await prisma.eventTeam.findMany({ where: { eventId: event.id }, include: { members: { include: { user: { select: { id: true, name: true } } } } }, orderBy: { name: 'asc' }, take: 500 });
    return teams.map((t) => ({ key: `t:${t.id}`, label: t.name, members: t.members.map((m) => m.user.name), userIds: t.members.map((m) => m.userId) }));
  }
  const regs = await prisma.registration.findMany({ where: { eventId: event.id, status: 'REGISTERED' }, include: { user: { select: { id: true, name: true } } }, orderBy: { createdAt: 'asc' }, take: 1000 });
  return regs.map((r) => ({ key: `u:${r.userId}`, label: r.user.name, members: [], userIds: [r.userId] }));
}

const getState = async (eventId) => (await prisma.eventJudging.findUnique({ where: { eventId } })) || { status: 'SETUP', publishedAt: null };
const publicEntry = (r) => ({ key: r.key, label: r.label, members: r.members, percent: r.percent, judges: r.judges, rank: r.rank });
const loadEvent = async (eventId) => {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, title: true, teamMax: true, organizerId: true, status: true } });
  if (!event) throw new HttpError(404, 'Event not found');
  return event;
};

// ---- organiser / admin ----

// GET /api/judging/event/:eventId/setup
const setup = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  const [state, criteria, judgeRows, scores, entries] = await Promise.all([
    getState(eventId),
    prisma.judgingCriterion.findMany({ where: { eventId }, orderBy: { position: 'asc' } }),
    prisma.eventJudge.findMany({ where: { eventId }, include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: 'asc' } }),
    prisma.judgeScore.findMany({ where: { eventId }, select: { judgeId: true, entryKey: true, criterionId: true, score: true } }),
    loadEntries(event),
  ]);
  const judges = judgeRows.map((j) => ({ userId: j.userId, name: j.user.name, email: j.user.email }));
  const board = J.leaderboard({ criteria, entries, scores, judgeIds: judges.map((j) => j.userId) });
  res.json({
    event: { id: event.id, title: event.title, teamEvent: (event.teamMax || 1) > 1 },
    status: state.status, publishedAt: state.publishedAt, hasScores: scores.length > 0,
    criteria: criteria.map((c) => ({ id: c.id, name: c.name, maxScore: c.maxScore, weight: c.weight })),
    judges, progress: J.progress({ criteria, entries, scores, judges }),
    entriesCount: entries.length, leaderboard: board.map(publicEntry),
  });
});

// PUT /api/judging/event/:eventId/criteria { criteria: [{ name, maxScore, weight }] }
const saveCriteria = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  await loadManagedEvent(eventId, req.user);
  const parsed = J.parseCriteria(req.body && req.body.criteria);
  if (parsed.error) throw new HttpError(400, parsed.error);
  if ((await prisma.judgeScore.count({ where: { eventId } })) > 0) throw new HttpError(409, 'Judges have already scored. The criteria can not change now.');
  await prisma.$transaction(async (tx) => {
    await tx.judgingCriterion.deleteMany({ where: { eventId } });
    await tx.judgingCriterion.createMany({ data: parsed.rows.map((r) => ({ ...r, eventId })) });
  });
  res.json({ saved: parsed.rows.length });
});

// POST /api/judging/event/:eventId/judges { email }
const addJudge = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  const { email } = z.object({ email: z.string().trim().toLowerCase().email().max(200) }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, isActive: true } });
  if (!user || !user.isActive) throw new HttpError(404, 'No active account uses that email. Ask the judge to sign up first.');
  if ((await prisma.eventJudge.count({ where: { eventId } })) >= MAX_JUDGES) throw new HttpError(400, `Up to ${MAX_JUDGES} judges per event.`);
  const had = await prisma.eventJudge.findUnique({ where: { eventId_userId: { eventId, userId: user.id } } });
  if (had) throw new HttpError(409, 'That person is already a judge.');
  await prisma.eventJudge.create({ data: { eventId, userId: user.id, addedById: req.user.id } });
  await notify(prisma, [user.id], { title: 'You are a judge', message: `${req.user.name} made you a judge for "${event.title}". You will score the entries on the Judging page once scoring opens.`, link: '/judging', type: 'GENERAL', refKey: `judge:${eventId}:${user.id}:added` });
  await audit(req, 'judging.judge.add', 'Event', eventId, { userId: user.id });
  res.status(201).json({ added: { userId: user.id, name: user.name } });
});

// DELETE /api/judging/event/:eventId/judges/:userId
const removeJudge = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const userId = parseId(req.params.userId, 'user id');
  await loadManagedEvent(eventId, req.user);
  await prisma.$transaction(async (tx) => {
    await tx.judgeScore.deleteMany({ where: { eventId, judgeId: userId } });
    await tx.eventJudge.deleteMany({ where: { eventId, userId } });
  });
  res.json({ removed: true });
});

// PATCH /api/judging/event/:eventId/status { status: 'OPEN' | 'PUBLISHED' | 'SETUP' }
const setStatus = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  const { status } = z.object({ status: z.enum(['SETUP', 'OPEN', 'PUBLISHED']) }).parse(req.body);
  const state = await getState(eventId);
  const [criteria, judgeRows, scores, entries] = await Promise.all([
    prisma.judgingCriterion.findMany({ where: { eventId } }),
    prisma.eventJudge.findMany({ where: { eventId }, select: { userId: true } }),
    prisma.judgeScore.findMany({ where: { eventId }, select: { judgeId: true, entryKey: true, criterionId: true, score: true } }),
    loadEntries(event),
  ]);
  if (status === 'OPEN') {
    if (criteria.length === 0) throw new HttpError(400, 'Add the scoring criteria first.');
    if (judgeRows.length === 0) throw new HttpError(400, 'Add at least one judge first.');
    if (entries.length === 0) throw new HttpError(400, (event.teamMax || 1) > 1 ? 'No teams have been formed for this event yet.' : 'Nobody is registered for this event yet.');
  }
  if (status === 'SETUP' && scores.length > 0) throw new HttpError(409, 'Judges have already scored, so you can not go back to setup.');
  if (status === 'PUBLISHED') {
    if (state.status === 'SETUP') throw new HttpError(400, 'Open scoring first.');
    const board = J.leaderboard({ criteria, entries, scores, judgeIds: judgeRows.map((j) => j.userId) });
    if (!board.some((r) => r.rank !== null)) throw new HttpError(400, 'No entry has been fully scored yet.');
  }
  await prisma.eventJudging.upsert({
    where: { eventId },
    update: { status, publishedAt: status === 'PUBLISHED' ? new Date() : null },
    create: { eventId, status, publishedAt: status === 'PUBLISHED' ? new Date() : null },
  });
  if (status === 'OPEN' && state.status === 'SETUP') {
    await notify(prisma, judgeRows.map((j) => j.userId), { title: 'Scoring is open', message: `You can now score the entries for "${event.title}".`, link: '/judging', type: 'GENERAL', refKey: `judge:${eventId}:open` });
  }
  if (status === 'PUBLISHED' && state.status !== 'PUBLISHED') {
    const ids = [...new Set(entries.flatMap((e) => e.userIds))];
    await notify(prisma, ids, { title: 'Results are out', message: `The results for "${event.title}" have been published.`, link: `/events/${eventId}`, type: 'GENERAL', refKey: `judging:${eventId}:published` });
  }
  await audit(req, 'judging.status', 'Event', eventId, { status });
  res.json({ status });
});

// ---- judges ----

// GET /api/judging/mine -> events I judge
const mine = asyncHandler(async (req, res) => {
  const rows = await prisma.eventJudge.findMany({ where: { userId: req.user.id }, include: { event: { select: { id: true, title: true, startsAt: true, venue: true, judging: { select: { status: true } } } } }, orderBy: { createdAt: 'desc' }, take: 50 });
  res.json({ events: rows.map((r) => ({ id: r.event.id, title: r.event.title, startsAt: r.event.startsAt, venue: r.event.venue, status: r.event.judging ? r.event.judging.status : 'SETUP' })) });
});

async function judgeContext(eventId, user) {
  const event = await loadEvent(eventId);
  const isJudge = await prisma.eventJudge.findUnique({ where: { eventId_userId: { eventId, userId: user.id } } });
  if (!isJudge) throw new HttpError(403, 'You are not a judge for this event.');
  return event;
}

// GET /api/judging/event/:eventId/sheet
const sheet = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await judgeContext(eventId, req.user);
  const [state, criteria, entries, mineScores] = await Promise.all([
    getState(eventId),
    prisma.judgingCriterion.findMany({ where: { eventId }, orderBy: { position: 'asc' } }),
    loadEntries(event),
    prisma.judgeScore.findMany({ where: { eventId, judgeId: req.user.id }, select: { entryKey: true, criterionId: true, score: true } }),
  ]);
  const byEntry = new Map();
  for (const s of mineScores) { if (!byEntry.has(s.entryKey)) byEntry.set(s.entryKey, {}); byEntry.get(s.entryKey)[s.criterionId] = s.score; }
  res.json({
    event: { id: event.id, title: event.title }, status: state.status,
    criteria: criteria.map((c) => ({ id: c.id, name: c.name, maxScore: c.maxScore, weight: c.weight })),
    entries: entries.map((e) => ({ key: e.key, label: e.label, members: e.members, conflict: e.userIds.includes(req.user.id), scores: byEntry.get(e.key) || {}, complete: J.judgePercent(criteria, byEntry.get(e.key) || {}) !== null })),
  });
});

const scoreBody = z.object({ entryKey: z.string().regex(/^[tu]:\d+$/), scores: z.record(z.string().regex(/^\d+$/), z.number().int().min(0).max(100)) });

// PUT /api/judging/event/:eventId/score { entryKey, scores: { "<criterionId>": 8, ... } }
const saveScore = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await judgeContext(eventId, req.user);
  const b = scoreBody.parse(req.body);
  if ((await getState(eventId)).status !== 'OPEN') throw new HttpError(409, 'Scoring is not open for this event right now.');
  const [criteria, entries] = await Promise.all([prisma.judgingCriterion.findMany({ where: { eventId } }), loadEntries(event)]);
  const entry = entries.find((e) => e.key === b.entryKey);
  if (!entry) throw new HttpError(404, 'That entry was not found.');
  if (entry.userIds.includes(req.user.id)) throw new HttpError(403, 'You can not score your own entry.');
  const rows = [];
  for (const [cid, score] of Object.entries(b.scores)) {
    const c = criteria.find((x) => x.id === Number(cid));
    if (!c) throw new HttpError(400, 'Unknown criterion.');
    if (score > c.maxScore) throw new HttpError(400, `"${c.name}" is out of ${c.maxScore}.`);
    rows.push({ criterionId: c.id, score });
  }
  if (rows.length === 0) throw new HttpError(400, 'Nothing to save.');
  await prisma.$transaction(rows.map((r) => prisma.judgeScore.upsert({
    where: { judgeId_entryKey_criterionId: { judgeId: req.user.id, entryKey: b.entryKey, criterionId: r.criterionId } },
    update: { score: r.score }, create: { eventId, judgeId: req.user.id, entryKey: b.entryKey, criterionId: r.criterionId, score: r.score },
  })));
  res.json({ saved: rows.length });
});

// ---- everyone ----

// GET /api/judging/event/:eventId/results -> published leaderboard (nothing until the organiser publishes)
const results = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadEvent(eventId);
  const state = await getState(eventId);
  if (state.status !== 'PUBLISHED') return res.json({ published: false });
  const [criteria, judgeRows, scores, entries] = await Promise.all([
    prisma.judgingCriterion.findMany({ where: { eventId }, orderBy: { position: 'asc' } }),
    prisma.eventJudge.findMany({ where: { eventId }, select: { userId: true } }),
    prisma.judgeScore.findMany({ where: { eventId }, select: { judgeId: true, entryKey: true, criterionId: true, score: true } }),
    loadEntries(event),
  ]);
  const board = J.leaderboard({ criteria, entries, scores, judgeIds: judgeRows.map((j) => j.userId) }).filter((r) => r.rank !== null).slice(0, 50);
  res.json({ published: true, publishedAt: state.publishedAt, criteria: criteria.map((c) => ({ name: c.name, maxScore: c.maxScore, weight: c.weight })), leaderboard: board.map(publicEntry) });
});

module.exports = { setup, saveCriteria, addJudge, removeJudge, setStatus, mine, sheet, saveScore, results };
