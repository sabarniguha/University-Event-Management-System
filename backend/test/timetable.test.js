const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const T = require(R('utils/timetable.js'));

test('parseSlot validates day, times and name', () => {
  assert.ok(T.parseSlot({ weekday: 8, start: '10:00', end: '11:00', title: 'Maths' }).error);
  assert.ok(T.parseSlot({ weekday: 1, start: '25:00', end: '26:00', title: 'Maths' }).error);
  assert.ok(T.parseSlot({ weekday: 1, start: '11:00', end: '10:00', title: 'Maths' }).error);
  assert.ok(T.parseSlot({ weekday: 1, start: '10:00', end: '11:00', title: 'M' }).error);
  assert.deepStrictEqual(T.parseSlot({ weekday: 2, start: '9:30', end: '11:00', title: ' Physics ' }).data, { weekday: 2, startMin: 570, endMin: 660, title: 'Physics' });
});

test('India is 330 minutes ahead of UTC', () => {
  assert.strictEqual(T.tzOffsetMin(new Date('2026-12-21T00:00:00Z'), 'Asia/Kolkata'), 330);
  assert.strictEqual(T.tzOffsetMin(new Date('2026-12-21T00:00:00Z'), 'UTC'), 0);
});

// 2026-12-22 is a Tuesday (weekday 2). 08:30Z is 14:00 in India.
const slots = [{ id: 1, weekday: 2, startMin: 13 * 60, endMin: 15 * 60, title: 'Maths' }, { id: 2, weekday: 3, startMin: 13 * 60, endMin: 15 * 60, title: 'Physics' }, { id: 3, weekday: 2, startMin: 9 * 60, endMin: 10 * 60, title: 'Lab' }];

test('an event overlapping a class on the same weekday is flagged, others are not', () => {
  const c = T.clashes(slots, '2026-12-22T08:30:00Z', '2026-12-22T10:30:00Z', 'Asia/Kolkata');
  assert.deepStrictEqual(c.map((x) => x.title), ['Maths']);
  assert.strictEqual(c[0].day, 'Tuesday');
  assert.strictEqual(c[0].start, '13:00');
});

test('touching times do not clash, and the time zone matters', () => {
  assert.deepStrictEqual(T.clashes(slots, '2026-12-22T09:30:00Z', '2026-12-22T11:00:00Z', 'Asia/Kolkata'), []); // starts exactly when Maths ends (15:00 local)
  // the same moment read in UTC is 08:30-10:30, which overlaps the 09:00 Lab instead of the 13:00 Maths
  assert.deepStrictEqual(T.clashes(slots, '2026-12-22T08:30:00Z', '2026-12-22T10:30:00Z', 'UTC').map((x) => x.title), ['Lab']);
});

test('a multi-day event checks every day', () => {
  const c = T.clashes(slots, '2026-12-22T03:30:00Z', '2026-12-23T12:00:00Z', 'Asia/Kolkata');
  assert.deepStrictEqual(c.map((x) => x.title).sort(), ['Lab', 'Maths', 'Physics']);
});

let rows;
stub('utils/prismaClient.js', {
  classSlot: {
    findMany: async (a) => rows.filter((r) => r.userId === a.where.userId && (a.where.weekday === undefined || r.weekday === a.where.weekday)),
    count: async () => rows.length,
    create: async (a) => { const r = { id: rows.length + 1, ...a.data }; rows.push(r); return r; },
    findUnique: async (a) => rows.find((r) => r.id === a.where.id) || null,
    delete: async (a) => { rows = rows.filter((r) => r.id !== a.where.id); return {}; },
  },
  event: { findUnique: async () => ({ startsAt: new Date('2026-12-22T08:30:00Z'), endsAt: new Date('2026-12-22T10:30:00Z'), mode: 'OFFLINE' }) },
});
const C = require(R('controllers/timetableController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const code = (e) => e.status || e.statusCode;

test('add, reject overlaps, clash endpoint and delete (own only)', async () => {
  rows = [];
  await call(C.add, { user: { id: 1 }, body: { weekday: 2, start: '13:00', end: '15:00', title: 'Maths' } });
  await assert.rejects(call(C.add, { user: { id: 1 }, body: { weekday: 2, start: '14:00', end: '16:00', title: 'Chem' } }), (e) => code(e) === 409);
  const r = await call(C.clash, { user: { id: 1 }, params: { eventId: '1' } });
  assert.strictEqual(r.clashes.length, 1);
  assert.strictEqual((await call(C.clash, { user: { id: 2 }, params: { eventId: '1' } })).hasTimetable, false);
  await assert.rejects(call(C.remove, { user: { id: 2 }, params: { id: '1' } }), (e) => code(e) === 404);
  await call(C.remove, { user: { id: 1 }, params: { id: '1' } });
  assert.strictEqual(rows.length, 0);
});
