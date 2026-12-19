const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const J = require(R('utils/judging.js'));

const criteria = [{ id: 1, name: 'Idea', maxScore: 10, weight: 3 }, { id: 2, name: 'Demo', maxScore: 10, weight: 7 }];

test('parseCriteria validates names, scores, weights and duplicates', () => {
  assert.ok(J.parseCriteria([]).error);
  assert.ok(J.parseCriteria([{ name: 'a', maxScore: 10, weight: 1 }]).error);
  assert.ok(J.parseCriteria([{ name: 'Idea', maxScore: 0, weight: 1 }]).error);
  assert.ok(J.parseCriteria([{ name: 'Idea', maxScore: 10, weight: 11 }]).error);
  assert.ok(J.parseCriteria([{ name: 'Idea', maxScore: 10, weight: 1 }, { name: 'idea', maxScore: 5, weight: 1 }]).error);
  const ok = J.parseCriteria([{ name: ' Idea ', maxScore: 10, weight: 3 }, { name: 'Demo', maxScore: 20, weight: 7 }]);
  assert.deepStrictEqual(ok.rows.map((r) => r.name), ['Idea', 'Demo']);
});

test('a judge percentage is weighted and needs every criterion', () => {
  assert.strictEqual(J.judgePercent(criteria, { 1: 10, 2: 5 }), 65); // (1*3 + .5*7) / 10
  assert.strictEqual(J.judgePercent(criteria, { 1: 10 }), null);
});

test('with 5 or more judges the highest and lowest are dropped', () => {
  assert.strictEqual(J.combine([50, 60]), 55);
  assert.strictEqual(J.combine([10, 60, 62, 64, 100]), 62);
});

const entries = [{ key: 'u:1', label: 'Ann', members: [], userIds: [1] }, { key: 'u:2', label: 'Bea', members: [], userIds: [2] }, { key: 'u:3', label: 'Cy', members: [], userIds: [3] }];
const sc = (judgeId, entryKey, a, b) => [{ judgeId, entryKey, criterionId: 1, score: a }, { judgeId, entryKey, criterionId: 2, score: b }];

test('leaderboard averages judges, ranks with ties, and puts unscored entries last', () => {
  const scores = [...sc(10, 'u:1', 10, 10), ...sc(11, 'u:1', 10, 10), ...sc(10, 'u:2', 10, 10), ...sc(11, 'u:2', 10, 10), ...sc(10, 'u:3', 5, 5)]; // Cy has one fully scored judge only
  const b = J.leaderboard({ criteria, entries, scores, judgeIds: [10, 11] });
  assert.deepStrictEqual(b.map((r) => [r.label, r.rank, r.percent]), [['Ann', 1, 100], ['Bea', 1, 100], ['Cy', 3, 50]]);
  const only = J.leaderboard({ criteria, entries, scores: sc(10, 'u:1', 1, 1), judgeIds: [10] });
  assert.strictEqual(only[0].label, 'Ann');
  assert.strictEqual(only[1].rank, null);
});

test('scores from removed judges are ignored', () => {
  const b = J.leaderboard({ criteria, entries, scores: [...sc(10, 'u:1', 10, 10), ...sc(99, 'u:2', 10, 10)], judgeIds: [10] });
  assert.strictEqual(b.find((r) => r.label === 'Bea').rank, null);
});

test('progress skips a judge\'s own entry', () => {
  const p = J.progress({ criteria, entries, scores: sc(1, 'u:2', 5, 5), judges: [{ userId: 1, name: 'Ann' }] });
  assert.deepStrictEqual(p[0], { userId: 1, name: 'Ann', done: 1, total: 2 });
});

// ---- controller ----
let state, crit, judges, scoreRows, regs, notified;
const reset = () => { state = null; crit = [{ id: 1, eventId: 5, name: 'Idea', maxScore: 10, weight: 3, position: 0 }, { id: 2, eventId: 5, name: 'Demo', maxScore: 10, weight: 7, position: 1 }]; judges = [{ eventId: 5, userId: 10, user: { id: 10, name: 'Judge Jo', email: 'j@u.edu' } }]; scoreRows = []; regs = [{ userId: 1, user: { id: 1, name: 'Ann' } }, { userId: 2, user: { id: 2, name: 'Bea' } }]; notified = []; };
reset();
const event = { id: 5, title: 'Hack', teamMax: 1, organizerId: 3 };
const db = {
  event: { findUnique: async () => event },
  eventJudging: { findUnique: async () => state, upsert: async (a) => { state = { ...(state || {}), ...a.create, ...a.update, eventId: 5 }; return state; } },
  judgingCriterion: { findMany: async () => crit, deleteMany: async () => { crit = []; return {}; }, createMany: async (a) => { crit = a.data.map((d, i) => ({ id: i + 1, ...d })); return {}; } },
  eventJudge: {
    findMany: async () => judges, count: async () => judges.length,
    findUnique: async (a) => judges.find((j) => j.userId === a.where.eventId_userId.userId) || null,
    create: async (a) => { judges.push({ ...a.data, user: { id: a.data.userId, name: 'New', email: 'n@u.edu' } }); },
  },
  judgeScore: {
    findMany: async (a) => scoreRows.filter((s) => !(a.where && a.where.judgeId) || s.judgeId === a.where.judgeId),
    count: async () => scoreRows.length,
    upsert: async (a) => { const k = a.where.judgeId_entryKey_criterionId; const ex = scoreRows.find((s) => s.judgeId === k.judgeId && s.entryKey === k.entryKey && s.criterionId === k.criterionId); if (ex) ex.score = a.update.score; else scoreRows.push({ ...a.create }); return {}; },
  },
  registration: { findMany: async () => regs },
  user: { findUnique: async (a) => (a.where.email === 'n@u.edu' ? { id: 77, name: 'New', isActive: true } : null) },
  $transaction: async (x) => (typeof x === 'function' ? x(db) : Promise.all(x)),
};
stub('utils/prismaClient.js', db);
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }), notifyAdmins: async () => {} });
stub('utils/audit.js', { audit: async () => {} });
stub('utils/access.js', { loadManagedEvent: async (id, user) => { if (user.id !== 3) { const e = new Error('no'); e.status = 403; throw e; } return event; } });
const C = require(R('controllers/judgingController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const code = (e) => e.status || e.statusCode;
const org = { id: 3, name: 'Org' };
const judge = { id: 10, name: 'Jo' };
const P = { eventId: '5' };

test('opening needs criteria, a judge and entries; then judges are told', async () => {
  reset(); crit = [];
  await assert.rejects(call(C.setStatus, { user: org, params: P, body: { status: 'OPEN' } }), (e) => code(e) === 400);
  reset();
  await call(C.setStatus, { user: org, params: P, body: { status: 'OPEN' } });
  assert.strictEqual(state.status, 'OPEN');
  assert.deepStrictEqual(notified[0].ids, [10]);
});

test('scoring only works while open, for a judge, within the top score, and never on your own entry', async () => {
  reset();
  const put = (user, body) => call(C.saveScore, { user, params: P, body });
  await assert.rejects(put(judge, { entryKey: 'u:1', scores: { 1: 5, 2: 5 } }), (e) => code(e) === 409); // not open yet
  state = { status: 'OPEN' };
  await assert.rejects(put({ id: 55, name: 'X' }, { entryKey: 'u:1', scores: { 1: 5 } }), (e) => code(e) === 403);
  await assert.rejects(put(judge, { entryKey: 'u:1', scores: { 1: 11 } }), (e) => code(e) === 400);
  await assert.rejects(put(judge, { entryKey: 'u:9', scores: { 1: 5 } }), (e) => code(e) === 404);
  const r = await put(judge, { entryKey: 'u:1', scores: { 1: 8, 2: 6 } });
  assert.strictEqual(r.saved, 2);
  await put(judge, { entryKey: 'u:1', scores: { 1: 9 } }); // edit one mark
  assert.strictEqual(scoreRows.find((s) => s.criterionId === 1).score, 9);
  judges.push({ eventId: 5, userId: 1, user: { id: 1, name: 'Ann' } });
  await assert.rejects(put({ id: 1, name: 'Ann' }, { entryKey: 'u:1', scores: { 1: 9, 2: 9 } }), (e) => code(e) === 403);
});

test('the sheet shows my marks and flags my own entry', async () => {
  reset(); state = { status: 'OPEN' }; judges.push({ eventId: 5, userId: 2, user: { id: 2, name: 'Bea' } });
  scoreRows.push({ judgeId: 2, entryKey: 'u:1', criterionId: 1, score: 7 }, { judgeId: 2, entryKey: 'u:1', criterionId: 2, score: 7 });
  const r = await call(C.sheet, { user: { id: 2, name: 'Bea' }, params: P });
  assert.strictEqual(r.entries.find((e) => e.key === 'u:2').conflict, true);
  assert.strictEqual(r.entries.find((e) => e.key === 'u:1').complete, true);
});

test('publishing needs a fully scored entry, and results stay hidden until then', async () => {
  reset(); state = { status: 'OPEN' };
  assert.strictEqual((await call(C.results, { user: null, params: P })).published, false);
  await assert.rejects(call(C.setStatus, { user: org, params: P, body: { status: 'PUBLISHED' } }), (e) => code(e) === 400);
  scoreRows.push({ judgeId: 10, entryKey: 'u:1', criterionId: 1, score: 10 }, { judgeId: 10, entryKey: 'u:1', criterionId: 2, score: 10 });
  await call(C.setStatus, { user: org, params: P, body: { status: 'PUBLISHED' } });
  const r = await call(C.results, { user: null, params: P });
  assert.strictEqual(r.published, true);
  assert.deepStrictEqual(r.leaderboard.map((x) => [x.label, x.rank, x.percent]), [['Ann', 1, 100]]);
  assert.ok(notified.some((n) => /Results are out/.test(n.p.title)));
});

test('criteria can not change after scoring; only managers can set things up', async () => {
  reset();
  await call(C.saveCriteria, { user: org, params: P, body: { criteria: [{ name: 'Idea', maxScore: 10, weight: 1 }] } });
  scoreRows.push({ judgeId: 10, entryKey: 'u:1', criterionId: 1, score: 1 });
  await assert.rejects(call(C.saveCriteria, { user: org, params: P, body: { criteria: [{ name: 'Idea', maxScore: 10, weight: 1 }] } }), (e) => code(e) === 409);
  await assert.rejects(call(C.setup, { user: { id: 9 }, params: P }), (e) => code(e) === 403);
});

test('adding a judge notifies them and refuses duplicates and unknown emails', async () => {
  reset();
  await call(C.addJudge, { user: org, params: P, body: { email: 'n@u.edu' } });
  assert.ok(judges.some((j) => j.userId === 77));
  await assert.rejects(call(C.addJudge, { user: org, params: P, body: { email: 'n@u.edu' } }), (e) => code(e) === 409);
  await assert.rejects(call(C.addJudge, { user: org, params: P, body: { email: 'zzz@u.edu' } }), (e) => code(e) === 404);
});
