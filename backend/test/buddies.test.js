const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const event = { id: 9, title: 'Hack', status: 'PUBLISHED', endsAt: new Date(Date.now() + 86400000) };
const U = {
  1: { id: 1, name: 'Ann Roy', department: 'CSE', year: 1, phone: '1', email: 'a@u.edu' },
  2: { id: 2, name: 'Bea Das', department: 'ECE', year: 3, phone: null, email: 'b@u.edu' },
  3: { id: 3, name: 'Cy Sen', department: 'CSE', year: 1, phone: '3', email: 'c@u.edu' },
  4: { id: 4, name: 'Di Pal', department: 'CSE', year: 2, phone: '4', email: 'd@u.edu' },
};
let rows, seats, notified, nextId;
const reset = () => { rows = []; seats = { 1: 'REGISTERED', 2: 'REGISTERED', 3: 'REGISTERED', 4: 'REGISTERED' }; notified = []; nextId = 1; };
reset();
const match = (row, w) => Object.entries(w).every(([k, v]) => (v && typeof v === 'object' && 'not' in v ? row[k] !== v.not : v && typeof v === 'object' && v.in ? v.in.includes(row[k]) : row[k] === v));
const db = {
  event: { findUnique: async () => event },
  user: { findUnique: async (a) => U[a.where.id] || null },
  registration: {
    findUnique: async (a) => { const s = seats[a.where.eventId_userId.userId]; return s ? { status: s } : null; },
    findMany: async (a) => Object.entries(seats).filter(([id, s]) => s === 'REGISTERED' && a.where.userId.in.includes(Number(id))).map(([id]) => ({ userId: Number(id) })),
  },
  eventBuddy: {
    findUnique: async (a) => { const r = rows.find((x) => x.userId === (a.where.eventId_userId || {}).userId); return r ? { ...r } : null; },
    findMany: async (a) => rows.filter((r) => match(r, a.where)).map((r) => ({ ...r, user: U[r.userId] })),
    count: async (a) => rows.filter((r) => match(r, a.where)).length,
    create: async (a) => { rows.push({ id: nextId++, createdAt: new Date(), partnerId: null, ...a.data }); return {}; },
    update: async (a) => { Object.assign(rows.find((r) => r.userId === a.where.eventId_userId.userId), a.data); return {}; },
    updateMany: async (a) => { const hit = rows.filter((r) => match(r, a.where)); hit.forEach((r) => Object.assign(r, a.data)); return { count: hit.length }; },
  },
  $transaction: async (fn) => fn(db),
};
stub('utils/prismaClient.js', db);
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }), notifyAdmins: async () => {} });
const C = require(R('controllers/buddyController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const code = (e) => e.status || e.statusCode;
const as = (id) => ({ id, name: U[id].name });
const join = (id, intro) => call(C.join, { user: as(id), params: { eventId: '9' }, body: { intro } });
const stat = (id) => call(C.status, { user: as(id), params: { eventId: '9' } });

test('only students with a confirmed seat can use it', async () => {
  reset(); seats[2] = 'CANCELLED';
  assert.strictEqual((await stat(2)).allowed, false);
  await assert.rejects(join(2), (e) => code(e) === 403);
});

test('the first student waits, the second is paired with them and both are told', async () => {
  reset();
  const first = await join(1, 'first year, a bit shy');
  assert.strictEqual(first.mine.status, 'LOOKING');
  const second = await join(3, 'new here too');
  assert.strictEqual(second.mine.status, 'MATCHED');
  assert.strictEqual(second.mine.partner.firstName, 'Ann');
  assert.strictEqual(second.mine.partner.intro, 'first year, a bit shy');
  assert.strictEqual((await stat(1)).mine.partner.firstName, 'Cy');
  assert.strictEqual(notified.length, 2);
});

test('scoring prefers the same department, then the same year, then the earlier sign-up', () => {
  const B = require(R('utils/buddies.js'));
  const me = { id: 1, department: 'CSE', year: 1 };
  const early = { userId: 2, createdAt: new Date(1), user: { department: 'ECE', year: 1 } };
  const sameDept = { userId: 3, createdAt: new Date(5), user: { department: 'cse', year: 3 } };
  const both = { userId: 4, createdAt: new Date(9), user: { department: 'CSE', year: 1 } };
  assert.strictEqual(B.pickPartner(me, [early, sameDept]).userId, 3);
  assert.strictEqual(B.pickPartner(me, [early, sameDept, both]).userId, 4);
  assert.strictEqual(B.pickPartner(me, [early, { ...early, userId: 5, createdAt: new Date(0) }]).userId, 5);
  assert.strictEqual(B.pickPartner(me, [{ userId: 1, user: {} }]), null);
});

test('joining twice is refused, nobody sees contact before a match', async () => {
  reset();
  await join(1);
  await assert.rejects(join(1), (e) => code(e) === 409);
  const s = await stat(1);
  assert.strictEqual(s.mine.partner, null);
  assert.strictEqual((await stat(3)).looking, 1);
});

test('leaving sends the buddy back to looking and re-pairs them when someone else waits', async () => {
  reset();
  await join(1); await join(3); await join(4);          // 1+3 matched, 4 looking
  await call(C.leave, { user: as(1), params: { eventId: '9' } });
  const s = await stat(3);
  assert.strictEqual(s.mine.status, 'MATCHED');
  assert.strictEqual(s.mine.partner.firstName, 'Di');
  assert.strictEqual((await stat(1)).mine, null);
});

test('a buddy who gives up their seat is dropped and I go back to looking', async () => {
  reset();
  await join(1); await join(3);
  seats[3] = 'CANCELLED';
  const s = await stat(1);
  assert.strictEqual(s.mine.status, 'LOOKING');
  assert.strictEqual(s.mine.partner, null);
});

test('can join again after leaving', async () => {
  reset();
  await join(1);
  await call(C.leave, { user: as(1), params: { eventId: '9' } });
  const r = await join(1, 'back again');
  assert.strictEqual(r.mine.status, 'LOOKING');
  await assert.rejects(call(C.leave, { user: as(2), params: { eventId: '9' } }), (e) => code(e) === 404);
});
