const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const now = new Date();
stub('utils/prismaClient.js', {
  event: { findMany: async () => [{ id: 1, organizerId: 10, category: 'Tech' }, { id: 2, organizerId: 10, category: 'Art' }, { id: 3, organizerId: 11, category: 'Tech' }], count: async () => 30 },
  $queryRaw: async () => [{ eventId: 1, n: 60 }, { eventId: 2, n: 50 }, { eventId: 3, n: 5 }],
  feedback: { groupBy: async () => [{ eventId: 1, _avg: { rating: 5 }, _count: { _all: 3 } }, { eventId: 2, _avg: { rating: 4 }, _count: { _all: 2 } }] },
  announcement: { count: async () => 6 },
  organizerProfile: { count: async () => 0 },
  user: { findMany: async (a) => (a.distinct ? [{ department: 'CSE' }] : [{ id: 10, name: 'Meera Das' }, { id: 11, name: 'Raj Roy' }, { id: 5, name: 'Asha Rao', department: 'CSE' }]) },
});
stub('controllers/rewardsController.js', { tally: async () => new Map([[5, { attended: 3, categories: 2, feedback: 1, teams: 0 }]]) });
const C = require(R('controllers/recognitionController.js'));
const call = (fn, user, query = {}) => new Promise((resolve, reject) => fn({ user, query }, { json: resolve }, reject));
const earned = (r) => r.badges.filter((b) => b.earned).map((b) => b.key);

test('organiser badges come from finished events, attendees, ratings and categories', async () => {
  const r = await call(C.me, { id: 10, role: 'ORGANIZER' });
  assert.deepStrictEqual(r.stats, { events: 2, attendees: 110, ratings: 5, avgRating: 4.6, categories: 2 });
  assert.deepStrictEqual(earned(r), ['first-event', 'crowd-puller', 'fan-favourite']);
});

test('admin badges count reviewed events and published announcements', async () => {
  const r = await call(C.me, { id: 1, role: 'ADMIN' });
  assert.deepStrictEqual(earned(r), ['first-approval', 'gatekeeper', 'town-crier']);
});

test('top organisers are ordered by attendees', async () => {
  const r = await call(C.organisers, { id: 11, role: 'ORGANIZER' });
  assert.deepStrictEqual(r.organisers.map((o) => [o.name, o.attendees, o.isMe]), [['Meera Das', 110, false], ['Raj Roy', 5, true]]);
});

test('most active students: names are shortened except for admins, and departments are listed', async () => {
  const o = await call(C.students, { id: 10, role: 'ORGANIZER' }, { department: 'CSE' });
  assert.strictEqual(o.students[0].name, 'Asha R.');
  assert.deepStrictEqual(o.departments, ['CSE']);
  const a = await call(C.students, { id: 1, role: 'ADMIN' });
  assert.strictEqual(a.students[0].name, 'Asha Rao');
});
