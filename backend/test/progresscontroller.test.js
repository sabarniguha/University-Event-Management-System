const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const today = new Date(); const daysAgo = (n) => new Date(today.getTime() - n * 864e5);
const wheres = {};
const rows = (name, list) => ({ findMany: async (a) => { wheres[name] = a.where; return list; } });
stub('utils/prismaClient.js', {
  registration: rows('registration', [{ createdAt: daysAgo(0) }, { createdAt: daysAgo(1) }, { createdAt: daysAgo(1) }]),
  attendance: rows('attendance', [{ checkedInAt: daysAgo(0), createdAt: daysAgo(0) }]),
  certificate: rows('certificate', []),
  volunteerHours: rows('volunteer', [{ createdAt: daysAgo(2), hours: 3 }]),
  event: rows('event', [{ startsAt: daysAgo(3) }]),
  payment: rows('payment', [{ paidAt: daysAgo(1), createdAt: daysAgo(1), amount: 49900 }]),
  feedback: rows('feedback', [{ createdAt: daysAgo(0), rating: 5 }, { createdAt: daysAgo(0), rating: 4 }]),
  user: rows('user', [{ createdAt: daysAgo(0) }]),
});
const { progress } = require(R('controllers/progressController.js'));
const run = (user, q = {}) => new Promise((resolve, reject) => progress({ user, query: q }, { json: resolve }, reject));

test('a student sees only their own numbers, with comparison and a streak', async () => {
  const r = await run({ id: 7, role: 'STUDENT' }, { granularity: 'daily' });
  assert.strictEqual(r.audience, 'student'); assert.strictEqual(r.labels.length, 30);
  assert.strictEqual(wheres.registration.userId, 7); assert.deepStrictEqual(wheres.attendance.registration, { userId: 7 });
  const reg = r.metrics.find((m) => m.key === 'registrations');
  assert.strictEqual(reg.total, 3); assert.strictEqual(reg.current + reg.previous, 3);
  assert.strictEqual(r.metrics.find((m) => m.key === 'volunteer').total, 3);
  assert.ok(r.streak.periods >= 1); assert.ok(r.insights.length >= 1);
});

test('an organiser is limited to their own events, in rupees and average rating', async () => {
  const r = await run({ id: 9, role: 'ORGANIZER' }, { granularity: 'monthly' });
  assert.strictEqual(r.audience, 'organiser');
  assert.deepStrictEqual(wheres.event.organizerId, 9); assert.deepStrictEqual(wheres.registration.event, { organizerId: 9 });
  assert.strictEqual(r.metrics.find((m) => m.key === 'revenue').total, 499);
  const rating = r.metrics.find((m) => m.key === 'rating');
  assert.strictEqual(rating.current, 4.5); assert.strictEqual(rating.total, null);
  assert.ok(!r.metrics.some((m) => m.key === 'users'));
});

test('an admin sees the whole platform including new users, with no owner filter', async () => {
  const r = await run({ id: 1, role: 'ADMIN' }, { granularity: 'weekly' });
  assert.strictEqual(r.audience, 'platform');
  assert.strictEqual(wheres.event.organizerId, undefined); assert.ok(r.metrics.some((m) => m.key === 'users'));
});

test('an unknown granularity is refused', async () => {
  await assert.rejects(run({ id: 1, role: 'STUDENT' }, { granularity: 'hourly' }), /granularity/);
});
