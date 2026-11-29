const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let asked = null; let calls = 0;
stub('utils/prismaClient.js', {
  feedback: { groupBy: async () => { calls += 1; return [
    { eventId: 1, _avg: { rating: 4 }, _count: { _all: 10 } }, { eventId: 2, _avg: { rating: 5 }, _count: { _all: 2 } }, { eventId: 3, _avg: { rating: 5 }, _count: { _all: 8 } }, { eventId: 4, _avg: { rating: 4.8 }, _count: { _all: 3 } }]; } },
  event: { findMany: async (a) => { asked = a; return a.where.id.in.filter((id) => id !== 4).map((id) => ({ id, title: `E${id}`, status: 'PUBLISHED', agenda: null, _count: { registrations: 5 } })); } },
});
const { topRated } = require(R('controllers/homeSpotlightController.js'));
const run = () => new Promise((resolve, reject) => topRated({}, { json: resolve }, reject));

test('ranks by average then number of reviews, only published events, with the rating attached', async () => {
  const r = await run();
  assert.strictEqual(asked.where.status, 'PUBLISHED');
  assert.deepStrictEqual(r.events.map((e) => e.id), [3, 2, 1]); // 4 was not published so it is dropped
  assert.deepStrictEqual(r.events[0].rating, { average: 5, count: 8 });
  assert.deepStrictEqual(r.events[0].agenda, []); assert.strictEqual(r.events[0].registeredCount, 5);
  assert.strictEqual(r.events[0]._count, undefined);
});

test('answers from a short-lived cache so the public page cannot hammer the database', async () => {
  const before = calls; await run(); await run();
  assert.strictEqual(calls, before);
});
