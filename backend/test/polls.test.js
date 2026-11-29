const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let regStatus = 'REGISTERED'; let votes = [{ userId: 2, choice: 0 }, { userId: 3, choice: 0 }, { userId: 4, choice: 1 }]; let dupe = false; let poll = { id: 1, eventId: 1, open: true, options: ['A', 'B'], event: { id: 1, status: 'PUBLISHED' } };
const created = [];
stub('utils/prismaClient.js', {
  event: { findUnique: async () => ({ id: 1, status: 'PUBLISHED', organizerId: 9 }) },
  registration: { findUnique: async () => (regStatus ? { status: regStatus } : null), findMany: async () => [{ userId: 2 }] },
  eventPoll: { findMany: async () => [{ id: 1, question: 'Q?', open: poll.open, options: ['A', 'B'], createdAt: new Date(0), votes }], findUnique: async () => poll, count: async () => 0, create: async (a) => { created.push(a.data); return { id: 5, question: a.data.question }; } },
  eventPollVote: { create: async () => { if (dupe) { const e = new Error('dup'); e.code = 'P2002'; throw e; } } },
});
stub('utils/access.js', { canManageEvent: (u, e) => u.role === 'ADMIN' || e.organizerId === u.id, loadManagedEvent: async () => ({ id: 1, title: 'Fest', status: 'PUBLISHED', endsAt: new Date(Date.now() + 1e6) }) });
stub('utils/notify.js', { notify: async () => {} });
stub('utils/audit.js', { audit: async () => {} });
const C = require(R('controllers/pollController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const status = (e) => e.status || e.statusCode;

test('an open poll hides its numbers until you vote; managers always see them', async () => {
  const s = await call(C.list, { params: { eventId: '1' }, user: { id: 50, role: 'STUDENT' } });
  assert.strictEqual(s.polls[0].showResults, false);
  assert.strictEqual(s.polls[0].options[0].votes, undefined);
  assert.strictEqual(s.canVote, true);
  const voted = await call(C.list, { params: { eventId: '1' }, user: { id: 2, role: 'STUDENT' } });
  assert.deepStrictEqual(voted.polls[0].options.map((o) => [o.votes, o.percent]), [[2, 67], [1, 33]]);
  assert.strictEqual(voted.polls[0].myChoice, 0);
  const m = await call(C.list, { params: { eventId: '1' }, user: { id: 9, role: 'ORGANIZER' } });
  assert.strictEqual(m.polls[0].showResults, true);
});

test('voting needs a seat, an open poll, a valid option, and only once', async () => {
  const req = { params: { id: '1' }, user: { id: 50, role: 'STUDENT' }, body: { choice: 1 } };
  assert.deepStrictEqual(await call(C.vote, req), { ok: true });
  await assert.rejects(call(C.vote, { ...req, body: { choice: 4 } }), (e) => status(e) === 400);
  regStatus = 'WAITLISTED';
  await assert.rejects(call(C.vote, req), (e) => status(e) === 403);
  regStatus = 'REGISTERED'; dupe = true;
  await assert.rejects(call(C.vote, req), (e) => status(e) === 409);
  dupe = false; poll = { ...poll, open: false };
  await assert.rejects(call(C.vote, req), (e) => status(e) === 400);
});

test('creating a poll rejects duplicate options and saves cleaned text', async () => {
  const user = { id: 9, role: 'ORGANIZER', name: 'Org' };
  await assert.rejects(call(C.create, { params: { eventId: '1' }, user, body: { question: 'Best?', options: ['Yes', 'yes'] } }), (e) => status(e) === 400);
  assert.deepStrictEqual(await call(C.create, { params: { eventId: '1' }, user, body: { question: 'Best  talk?', options: ['Talk 1', 'Talk 2'] } }), { id: 5 });
  assert.strictEqual(created[0].question, 'Best talk?');
});
