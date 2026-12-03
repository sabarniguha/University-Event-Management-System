const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const P = require(R('utils/planner.js'));

// 2026-12-04 is a Friday; 2026-12-05 a Saturday (UTC noon = 5:30 pm India time)
const ev = (date, registered, present) => ({ startsAt: new Date(`${date}T12:00:00Z`), registered, present });

test('weekday and time-slot summaries use India time', () => {
  const rows = [ev('2026-12-04', 100, 80), ev('2026-12-11', 60, 30), ev('2026-12-05', 10, 5)];
  const w = P.byWeekday(rows);
  assert.deepStrictEqual([w[5].label, w[5].events, w[5].avgRegistrations, w[5].showUpRate], ['Friday', 2, 80, 69]);
  assert.strictEqual(w[6].events, 1);
  assert.strictEqual(P.bySlot(rows)[2].events, 3); // 12:00 UTC is 5:30 pm IST, so evening
  assert.strictEqual(P.hourOf(new Date('2026-12-04T19:00:00Z')), 0); // 19:00 UTC is 00:30 next day IST
});

test('best bucket ignores thin data', () => {
  const w = P.byWeekday([ev('2026-12-04', 100, 80), ev('2026-12-11', 60, 30), ev('2026-12-05', 500, 400)]);
  assert.strictEqual(P.best(w).label, 'Friday'); // Saturday has one event only, so it does not count
  assert.strictEqual(P.best(P.byWeekday([ev('2026-12-04', 1, 1)])), null);
});

test('suggestions prefer strong weekdays and avoid days that are already busy', () => {
  const w = P.byWeekday([ev('2026-12-04', 100, 80), ev('2026-12-11', 100, 80), ev('2026-12-07', 10, 5), ev('2026-12-14', 10, 5)]);
  const from = new Date('2026-12-02T00:00:00Z'); // Wednesday
  const none = P.suggest(w, [], from, 14, 3);
  assert.strictEqual(none[0].weekday, 'Friday');
  const busy = P.suggest(w, [{ startsAt: new Date('2026-12-04T10:00:00Z') }, { startsAt: new Date('2026-12-04T11:00:00Z') }], from, 14, 3);
  assert.ok(busy[0].date !== '2026-12-04');
  assert.match(none[0].reason, /Fridays average 100 registrations/);
});

test('endpoint wires past events, registrations and attendance together', async () => {
  const past = [{ id: 1, startsAt: new Date('2026-11-06T12:00:00Z') }, { id: 2, startsAt: new Date('2026-11-13T12:00:00Z') }];
  stub('utils/prismaClient.js', {
    event: { findMany: async (a) => (a.distinct ? [{ category: 'Tech' }, { category: 'Art' }] : a.where.endsAt ? past : []) },
    registration: { groupBy: async () => [{ eventId: 1, _count: { _all: 40 } }, { eventId: 2, _count: { _all: 20 } }] },
    $queryRaw: async () => [{ eventId: 1, n: 30 }, { eventId: 2, n: 10 }],
  });
  delete require.cache[require.resolve(R('controllers/plannerController.js'))];
  const C = require(R('controllers/plannerController.js'));
  const r = await new Promise((resolve, reject) => C.bestTime({ query: {} }, { json: resolve }, reject));
  assert.strictEqual(r.basedOn, 2);
  assert.deepStrictEqual([r.bestWeekday.label, r.bestWeekday.avgRegistrations, r.bestWeekday.showUpRate], ['Friday', 30, 67]);
  assert.deepStrictEqual(r.categories, ['Art', 'Tech']);
  assert.strictEqual(r.suggestions.length, 3);
});
