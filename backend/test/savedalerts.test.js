const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const now = new Date('2026-12-12T06:00:00Z');
let events = []; let taken = []; let saved = []; let holders = []; let where; const notified = [];
stub('utils/prismaClient.js', {
  event: { findMany: async (a) => { where = a.where; return events; } },
  registration: { groupBy: async () => taken, findMany: async () => holders },
  savedEvent: { findMany: async () => saved },
});
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }) });
const S = require(R('utils/savedAlerts.js'));
const ev = (o) => ({ id: 1, title: 'Fest', capacity: 100, registrationDeadline: null, ...o });

test('alerts fire for a deadline within 24 hours and for few seats left, not otherwise', () => {
  assert.deepStrictEqual(S.alertsFor(ev({ registrationDeadline: new Date('2026-12-12T20:00:00Z') }), 10, now), ['closing']);
  assert.deepStrictEqual(S.alertsFor(ev({ registrationDeadline: new Date('2026-12-15T20:00:00Z') }), 10, now), []);
  assert.deepStrictEqual(S.alertsFor(ev({ registrationDeadline: new Date('2026-12-11T20:00:00Z') }), 10, now), []); // already closed
  assert.deepStrictEqual(S.alertsFor(ev(), 92, now), ['seats']); // 8 left of 100 (limit 10)
  assert.deepStrictEqual(S.alertsFor(ev(), 80, now), []);
  assert.deepStrictEqual(S.alertsFor(ev(), 100, now), []); // full: nothing to alert about
  assert.deepStrictEqual(S.alertsFor(ev({ capacity: 20 }), 17, now), ['seats']); // small events use the minimum of 3
});

test('only students who saved the event and hold no seat are told, once per kind', async () => {
  events = [ev({ capacity: 50, registrationDeadline: new Date('2026-12-12T20:00:00Z') })];
  taken = [{ eventId: 1, _count: { _all: 47 } }];
  saved = [{ userId: 3 }, { userId: 4 }, { userId: 5 }];
  holders = [{ userId: 4 }];
  const r = await S.sendSavedAlerts(now);
  assert.strictEqual(r.alerts, 2);
  assert.deepStrictEqual(notified.map((n) => n.ids), [[3, 5], [3, 5]]);
  assert.deepStrictEqual(notified.map((n) => n.p.refKey), ['savedalert:closing:1', 'savedalert:seats:1']);
  assert.ok(/Only 3 seats left/.test(notified[1].p.message));
  assert.strictEqual(where.status, 'PUBLISHED');
  assert.deepStrictEqual(where.savedBy, { some: {} }); // must match the Event.savedBy relation in schema.prisma
});

test('nothing happens when no saved event needs an alert', async () => {
  notified.length = 0;
  events = [ev()]; taken = [{ eventId: 1, _count: { _all: 10 } }];
  assert.strictEqual((await S.sendSavedAlerts(now)).alerts, 0);
  assert.strictEqual(notified.length, 0);
});
