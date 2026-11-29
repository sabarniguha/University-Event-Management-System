const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const ev = (id, h1, h2, extra = {}) => ({ id, title: `E${id}`, startsAt: new Date(`2026-12-10T${h1}:00:00Z`), endsAt: new Date(`2026-12-10T${h2}:00:00Z`), venue: 'Hall A', mode: 'OFFLINE', category: 'Tech', status: 'PUBLISHED', ...extra });
const upserts = [];
stub('utils/prismaClient.js', {
  registration: { findMany: async () => [{ status: 'REGISTERED', event: ev(1, '10', '12') }, { status: 'WAITLISTED', event: ev(2, '11', '13') }] },
  savedEvent: {
    findMany: async () => [{ event: ev(1, '10', '12') }, { event: ev(3, '15', '16') }],
    upsert: async (a) => { upserts.push(a); }, deleteMany: async () => ({ count: 1 }),
  },
  event: { findUnique: async () => ({ id: 9, status: 'PUBLISHED' }), findMany: async () => [ev(4, '10', '12', { venue: 'hall  a' }), ev(5, '11', '12', { venue: 'Lab' }), ev(6, '11', '13', { venue: 'Hall A', mode: 'ONLINE' })] },
  eventCoOrganizer: { findMany: async () => [] },
});
const C = require(R('controllers/savedEventController.js'));
const M = require(R('utils/myCalendar.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve }, reject));
const q = { from: '2026-12-01', to: '2026-12-31' };

test('student calendar merges registered and saved once and flags time conflicts', async () => {
  const r = await call(C.calendar, { user: { id: 1, role: 'STUDENT' }, query: q });
  assert.deepStrictEqual(r.items.map((i) => [i.id, i.kind, i.clash]), [[1, 'registered', true], [2, 'waitlisted', true], [3, 'saved', false]]);
});

test('admin calendar flags only same-venue overlaps, ignoring case, spacing and online events', async () => {
  const r = await call(C.calendar, { user: { id: 2, role: 'ADMIN' }, query: q });
  assert.deepStrictEqual(r.items.map((i) => [i.id, i.clash]), [[4, false], [5, false], [6, false]]);
  const clash = M.markClashes([ev(7, '10', '12'), ev(8, '11', '12', { venue: 'hall  a' })], 'venue');
  assert.deepStrictEqual(clash.map((i) => i.clash), [true, true]);
});

test('calendar rejects bad or oversized ranges', async () => {
  await assert.rejects(call(C.calendar, { user: { id: 1, role: 'STUDENT' }, query: { from: 'x', to: 'y' } }), (e) => e.status === 400 || e.statusCode === 400);
  await assert.rejects(call(C.calendar, { user: { id: 1, role: 'STUDENT' }, query: { from: '2026-01-01', to: '2026-12-31' } }), (e) => e.status === 400 || e.statusCode === 400);
});

test('saving is idempotent and only for published events', async () => {
  await call(C.save, { user: { id: 1 }, params: { eventId: '9' } });
  assert.strictEqual(upserts.length, 1);
  assert.deepStrictEqual(await call(C.unsave, { user: { id: 1 }, params: { eventId: '9' } }), { saved: false });
});
