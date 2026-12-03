const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let current = []; const log = []; let regStatus = 'REGISTERED'; const notes = [];
stub('utils/prismaClient.js', {
  event: { findUnique: async () => ({ id: 1, status: 'PUBLISHED', organizerId: 9 }) },
  registration: { findUnique: async () => (regStatus ? { status: regStatus } : null), findMany: async () => [{ userId: 5 }] },
  eventChecklistItem: {
    findMany: async (a) => (a.include ? current.map((c) => ({ ...c, ticks: c.done ? [{ id: 1 }] : [] })) : current),
    deleteMany: async (a) => log.push(['delete', a.where.id.in]), update: async (a) => log.push(['update', a.where.id, a.data.position]),
    create: async (a) => log.push(['create', a.data.text, a.data.position]), findUnique: async () => ({ id: 3, eventId: 1 }),
  },
  eventChecklistTick: { upsert: async () => log.push(['tick']), deleteMany: async () => log.push(['untick']) },
});
stub('utils/access.js', { canManageEvent: (u, e) => u.role === 'ADMIN' || u.id === e.organizerId, loadManagedEvent: async () => ({ id: 1, title: 'Fest', status: 'PUBLISHED' }) });
stub('utils/notify.js', { notify: async (p, ids, n) => { notes.push(n); } });
stub('utils/audit.js', { audit: async () => {} });
const C = require(R('controllers/checklistController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const status = (e) => e.status || e.statusCode;
const org = { id: 9, role: 'ORGANIZER', name: 'Org' };

test('saving keeps ticks on unchanged items, drops removed ones, adds new ones and tells students once', async () => {
  current = [{ id: 1, text: 'College ID' }, { id: 2, text: 'Old item' }];
  await call(C.save, { params: { eventId: '1' }, user: org, body: { items: ['college id', 'Laptop', 'laptop', '  '] } });
  assert.deepStrictEqual(log, [['delete', [2]], ['update', 1, 0], ['create', 'Laptop', 1]]); // duplicate and blank removed
  assert.strictEqual(notes.length, 0); // list already existed
  log.length = 0; current = [];
  await call(C.save, { params: { eventId: '1' }, user: org, body: { items: ['ID card'] } });
  assert.strictEqual(notes.length, 1);
  assert.match(notes[0].message, /1 thing to bring/);
});

test('only managers and registered students can read it, and a student sees their own ticks', async () => {
  current = [{ id: 1, text: 'ID card', done: true }];
  const s = await call(C.get, { params: { eventId: '1' }, user: { id: 5, role: 'STUDENT' } });
  assert.deepStrictEqual(s.items, [{ id: 1, text: 'ID card', done: true }]);
  regStatus = null;
  assert.deepStrictEqual(await call(C.get, { params: { eventId: '1' }, user: { id: 6, role: 'STUDENT' } }), { canManage: false, visible: false, items: [] });
  assert.strictEqual((await call(C.get, { params: { eventId: '1' }, user: org })).canManage, true);
});

test('ticking needs a registration', async () => {
  regStatus = null;
  await assert.rejects(call(C.tick, { params: { id: '3' }, user: { id: 6 }, body: { done: true } }), (e) => status(e) === 403);
  regStatus = 'REGISTERED';
  assert.deepStrictEqual(await call(C.tick, { params: { id: '3' }, user: { id: 5 }, body: { done: true } }), { done: true });
});
