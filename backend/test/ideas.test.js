const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let todayCount = 0; let existingVote = null; let idea = { id: 1, title: 'Hackathon', userId: 3, status: 'OPEN' }; const notified = []; let created; let voteDeleted = false;
const full = (o) => ({ createdAt: new Date(), description: 'd', category: null, responseNote: null, user: { name: 'Asha Rao' }, event: null, _count: { votes: 2 }, ...o });
stub('utils/prismaClient.js', {
  event: { findUnique: async (a) => (a.where.id === 5 ? { id: 5, organizerId: 9 } : null) },
  eventIdea: {
    count: async () => todayCount,
    create: async (a) => { created = a.data; return full({ id: 1, ...a.data, votes: undefined, status: 'OPEN', userId: a.data.userId }); },
    findUnique: async () => idea,
    update: async (a) => full({ id: 1, userId: 3, ...a.data, event: a.data.eventId ? { id: a.data.eventId, title: 'Hack' } : null }),
    delete: async () => ({}),
  },
  eventIdeaVote: {
    findUnique: async () => existingVote,
    create: async () => ({}),
    delete: async () => { voteDeleted = true; },
    count: async () => 3,
    findMany: async () => [{ userId: 7 }, { userId: 8 }],
  },
});
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }) });
stub('utils/audit.js', { audit: async () => {} });
const U = require(R('utils/ideas.js'));
const C = require(R('controllers/ideaController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const status = (e) => e.status || e.statusCode;
const student = { id: 3, role: 'STUDENT' };

test('ideas rank open ones by votes first and show authors by short name only', () => {
  const a = { id: 1, status: 'OPEN', votes: 5, createdAt: '2026-12-01' };
  const b = { id: 2, status: 'DONE', votes: 50, createdAt: '2026-12-02' };
  const c = { id: 3, status: 'OPEN', votes: 9, createdAt: '2026-12-01' };
  assert.deepStrictEqual([a, b, c].sort(U.byDemand).map((x) => x.id), [3, 1, 2]);
  const s = U.shape(full({ id: 1, userId: 3 }), 3, new Set([1]));
  assert.strictEqual(s.mine, true);
  assert.strictEqual(s.voted, true);
  assert.ok(!JSON.stringify(s).includes('Asha Rao'));
});

test('a student can post an idea (their own vote counts) but only 5 a day', async () => {
  const r = await call(C.create, { user: student, body: { title: 'Hackathon night', description: 'A 12 hour hackathon for first years.' } });
  assert.deepStrictEqual(created.votes, { create: { userId: 3 } });
  assert.strictEqual(r.idea.voted, true);
  todayCount = 5;
  await assert.rejects(call(C.create, { user: student, body: { title: 'Another idea', description: 'Something fun to do.' } }), (e) => status(e) === 429);
  await assert.rejects(call(C.create, { user: student, body: { title: 'x', description: 'short' } }));
});

test('voting toggles, and closed ideas take no votes', async () => {
  existingVote = null; todayCount = 0;
  assert.strictEqual((await call(C.vote, { params: { id: '1' }, user: student })).voted, true);
  existingVote = { id: 1 };
  assert.strictEqual((await call(C.vote, { params: { id: '1' }, user: student })).voted, false);
  assert.ok(voteDeleted);
  idea = { ...idea, status: 'DONE' };
  await assert.rejects(call(C.vote, { params: { id: '1' }, user: student }), (e) => status(e) === 409);
  idea = { ...idea, status: 'OPEN' };
});

test('an organiser picking up an idea tells everyone who voted, and can only link their own event', async () => {
  const r = await call(C.respond, { params: { id: '1' }, user: { id: 9, role: 'ORGANIZER' }, body: { status: 'PLANNED', note: 'See you there', eventId: 5 } });
  assert.strictEqual(r.idea.event.id, 5);
  assert.deepStrictEqual(notified[0].ids.sort(), [3, 7, 8]);
  await assert.rejects(call(C.respond, { params: { id: '1' }, user: { id: 10, role: 'ORGANIZER' }, body: { status: 'DONE', eventId: 5 } }), (e) => status(e) === 403);
  await assert.rejects(call(C.respond, { params: { id: '1' }, user: { id: 9, role: 'ORGANIZER' }, body: { status: 'DONE', eventId: 99 } }), (e) => status(e) === 404);
});

test('only the author (while open) or an admin can remove an idea', async () => {
  assert.ok(await call(C.remove, { params: { id: '1' }, user: student }));
  await assert.rejects(call(C.remove, { params: { id: '1' }, user: { id: 4, role: 'STUDENT' } }), (e) => status(e) === 403);
  assert.ok(await call(C.remove, { params: { id: '1' }, user: { id: 1, role: 'ADMIN' } }));
});
