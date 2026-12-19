const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const L = require(R('utils/lostFound.js'));

const day = 86400000;
const mkEvent = (startOffset, endOffset) => ({ status: 'PUBLISHED', startsAt: new Date(Date.now() + startOffset * day), endsAt: new Date(Date.now() + endOffset * day) });

test('the board opens the day before and closes two weeks after the event', () => {
  assert.ok(L.postWindow(mkEvent(5, 6)));
  assert.strictEqual(L.postWindow(mkEvent(0.5, 1)), null);
  assert.strictEqual(L.postWindow(mkEvent(-3, -2)), null);
  assert.ok(L.postWindow(mkEvent(-30, -20)));
  assert.ok(L.postWindow({ ...mkEvent(0, 1), status: 'DRAFT' }));
});

test('parseItem needs a kind and a title', () => {
  assert.ok(L.parseItem({ kind: 'X', title: 'Bottle' }).error);
  assert.ok(L.parseItem({ kind: 'LOST', title: 'a' }).error);
  assert.deepStrictEqual(L.parseItem({ kind: 'FOUND', title: ' Blue bottle ', place: ' Hall B ' }).data, { kind: 'FOUND', title: 'Blue bottle', description: null, place: 'Hall B' });
});

let items, regs, notified;
const reset = () => { items = []; regs = { 1: 'REGISTERED', 2: 'REGISTERED', 3: 'CANCELLED' }; notified = []; };
reset();
let event = { id: 5, title: 'Fest', organizerId: 9, status: 'PUBLISHED', startsAt: new Date(Date.now() - day), endsAt: new Date(Date.now() + day) };
stub('utils/prismaClient.js', {
  event: { findUnique: async () => event },
  registration: { findUnique: async (a) => (regs[a.where.eventId_userId.userId] ? { status: regs[a.where.eventId_userId.userId] } : null) },
  lostFoundItem: {
    findMany: async () => items.map((i) => ({ ...i, user: { name: 'Ann Roy' } })), count: async (a) => items.filter((i) => i.userId === a.where.userId && i.status === 'OPEN').length,
    create: async (a) => { const r = { id: items.length + 1, status: 'OPEN', createdAt: new Date(), ...a.data }; items.push(r); return { ...r, user: { name: 'Ann Roy' } }; },
    findUnique: async (a) => items.find((i) => i.id === a.where.id) || null,
    update: async (a) => { Object.assign(items.find((i) => i.id === a.where.id), a.data); return {}; },
    delete: async (a) => { items = items.filter((i) => i.id !== a.where.id); return {}; },
  },
});
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }), notifyAdmins: async () => {} });
const C = require(R('controllers/lostFoundController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const code = (e) => e.status || e.statusCode;
const P = { eventId: '5' };
const st = (id) => ({ id, role: 'STUDENT', name: `S${id}`, email: `s${id}@u.edu` });

test('seat holders post and see items with first names; outsiders see nothing', async () => {
  reset();
  await call(C.post, { user: st(1), params: P, body: { kind: 'LOST', title: 'Blue bottle', place: 'Hall B' } });
  const l = await call(C.list, { user: st(2), params: P });
  assert.strictEqual(l.items[0].by, 'Ann');
  assert.strictEqual(l.items[0].mine, false);
  assert.strictEqual((await call(C.list, { user: st(3), params: P })).allowed, false);
  await assert.rejects(call(C.post, { user: st(3), params: P, body: { kind: 'LOST', title: 'Keys' } }), (e) => code(e) === 403);
});

test('the board is closed before it opens and limits open posts to five', async () => {
  reset();
  const keep = event; event = { ...event, startsAt: new Date(Date.now() + 9 * day), endsAt: new Date(Date.now() + 10 * day) };
  await assert.rejects(call(C.post, { user: st(1), params: P, body: { kind: 'LOST', title: 'Keys' } }), (e) => code(e) === 409);
  event = keep;
  for (let i = 0; i < 5; i += 1) await call(C.post, { user: st(1), params: P, body: { kind: 'LOST', title: `Item ${i}` } });
  await assert.rejects(call(C.post, { user: st(1), params: P, body: { kind: 'LOST', title: 'One more' } }), (e) => code(e) === 429);
});

test('replying tells the poster who you are; you can not reply to yourself', async () => {
  reset();
  await call(C.post, { user: st(1), params: P, body: { kind: 'FOUND', title: 'Black umbrella' } });
  await call(C.respond, { user: st(2), params: { id: '1' }, body: { message: 'It is mine' } });
  assert.deepStrictEqual(notified[0].ids, [1]);
  assert.ok(notified[0].p.message.includes('s2@u.edu'));
  await assert.rejects(call(C.respond, { user: st(1), params: { id: '1' }, body: {} }), (e) => code(e) === 409);
});

test('poster or organiser can mark it sorted or remove it; others can not', async () => {
  reset();
  await call(C.post, { user: st(1), params: P, body: { kind: 'LOST', title: 'ID card' } });
  await assert.rejects(call(C.resolve, { user: st(2), params: { id: '1' } }), (e) => code(e) === 403);
  await call(C.resolve, { user: { id: 9, role: 'ORGANIZER' }, params: { id: '1' } });
  assert.strictEqual(items[0].status, 'RESOLVED');
  await assert.rejects(call(C.respond, { user: st(2), params: { id: '1' }, body: {} }), (e) => code(e) === 404);
  await call(C.remove, { user: st(1), params: { id: '1' } });
  assert.strictEqual(items.length, 0);
});
