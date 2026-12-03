const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const Q = require(R('utils/quests.js'));

test('weeks start on Monday in India time', () => {
  // Wed 2026-12-02 12:00 UTC -> Monday 2026-11-30 00:00 IST = Sun 2026-11-29 18:30 UTC
  assert.strictEqual(Q.weekStart(new Date('2026-12-02T12:00:00Z')).toISOString(), '2026-11-29T18:30:00.000Z');
  // Sunday 23:00 IST still belongs to the week that began the Monday before
  assert.strictEqual(Q.weekStart(new Date('2026-12-06T17:30:00Z')).toISOString(), '2026-11-29T18:30:00.000Z');
  // Sunday 19:00 UTC is already Monday 00:30 IST: a new week
  assert.strictEqual(Q.weekStart(new Date('2026-12-06T19:00:00Z')).toISOString(), '2026-12-06T18:30:00.000Z');
});

test('quests complete at their targets and cap the progress shown', () => {
  const r = Q.evaluate({ registered: 3, attended: 1, categories: 1, rated: 0, saved: 1 });
  assert.deepStrictEqual(r.quests.map((q) => [q.key, q.have, q.done]), [['signup', 1, true], ['showup', 1, false], ['explorer', 1, false], ['critic', 0, false], ['planner', 1, true]]);
  assert.strictEqual(r.done, 2);
});

test('streak counts finished weeks and forgives a week still in progress', () => {
  assert.strictEqual(Q.streak([4, 3, 5, 1]), 3); // current week not done yet, the three before were won
  assert.strictEqual(Q.streak([4, 3, 5, 3]), 4);
  assert.strictEqual(Q.streak([4, 1, 5, 3]), 2);
  assert.strictEqual(Q.streak([4, 1, 5, 1]), 1);
  assert.strictEqual(Q.streak([0, 0, 0, 0]), 0);
});

test('endpoint turns a student\'s activity into this week\'s progress', async () => {
  const now = new Date();
  stub('utils/prismaClient.js', {
    registration: { findMany: async () => [{ createdAt: now }] },
    attendance: { findMany: async () => [{ createdAt: now, checkedInAt: now, registration: { event: { category: 'Tech' } } }, { createdAt: now, checkedInAt: null, registration: { event: { category: 'Art' } } }] },
    feedback: { findMany: async () => [] },
    savedEvent: { findMany: async () => [{ createdAt: now }] },
  });
  const C = require(R('controllers/questController.js'));
  const r = await new Promise((resolve, reject) => C.mine({ user: { id: 1 } }, { json: resolve }, reject));
  assert.strictEqual(r.thisWeek.done, 4);
  assert.strictEqual(r.streak, 1);
  assert.strictEqual(r.history.length, 3);
  assert.strictEqual(r.thisWeek.quests.find((q) => q.key === 'explorer').done, true);
});
