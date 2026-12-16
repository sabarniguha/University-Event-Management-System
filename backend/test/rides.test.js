const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const day = 86400000;
const event = { id: 9, title: 'Hack', status: 'PUBLISHED', startsAt: new Date(Date.now() + 5 * day), endsAt: new Date(Date.now() + 6 * day) };
const U = { 1: { name: 'Ann Roy', department: 'CSE', phone: '111', email: 'a@u.edu' }, 2: { name: 'Bea Das', department: 'IT', phone: '222', email: 'b@u.edu' }, 3: { name: 'Cy Sen', department: 'ECE', phone: null, email: 'c@u.edu' } };
let rides, reqs, regs, notified;
const reset = () => { rides = []; reqs = []; regs = { 1: 'REGISTERED', 2: 'REGISTERED', 3: 'CANCELLED' }; notified = []; };
reset();
const withInc = (r) => ({ ...r, event, user: U[r.userId], requests: reqs.filter((q) => q.rideId === r.id).map((q) => ({ ...q, user: U[q.userId] })) });
const match = (row, w) => Object.entries(w).every(([k, v]) => (v && typeof v === 'object' && v.in ? v.in.includes(row[k]) : row[k] === v));
const db = {
  registration: { findUnique: async (a) => { const s = regs[a.where.eventId_userId.userId]; return s ? { status: s } : null; } },
  event: { findUnique: async () => event },
  eventRide: {
    count: async (a) => rides.filter((r) => match(r, a.where)).length,
    create: async (a) => { const r = { id: rides.length + 1, status: 'OPEN', createdAt: new Date(), ...a.data }; rides.push(r); return withInc(r); },
    findMany: async () => rides.filter((r) => ['OPEN', 'FULL'].includes(r.status)).map(withInc),
    findUnique: async (a) => { const r = rides.find((x) => x.id === a.where.id); return r ? withInc(r) : null; },
    update: async (a) => { Object.assign(rides.find((x) => x.id === a.where.id), a.data); return {}; },
    updateMany: async (a) => { const rows = rides.filter((r) => match(r, a.where)); rows.forEach((r) => Object.assign(r, a.data)); return { count: rows.length }; },
  },
  eventRideRequest: {
    create: async (a) => { const q = { id: reqs.length + 1, status: 'PENDING', ...a.data }; reqs.push(q); return q; },
    findUnique: async (a) => { const q = reqs.find((x) => x.id === a.where.id); return q ? { ...q, ride: withInc(rides.find((r) => r.id === q.rideId)) } : null; },
    update: async (a) => { Object.assign(reqs.find((x) => x.id === a.where.id), a.data); return {}; },
    updateMany: async (a) => { const rows = reqs.filter((q) => match(q, a.where)); rows.forEach((q) => Object.assign(q, a.data)); return { count: rows.length }; },
  },
  $transaction: async (fn) => fn(db),
};
stub('utils/prismaClient.js', db);
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }), notifyAdmins: async () => {} });
stub('utils/audit.js', { audit: async () => {} });
const C = require(R('controllers/rideController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const status = (e) => e.status || e.statusCode;
const u = (id) => ({ id, name: U[id].name });
const depart = new Date(Date.now() + 3 * day).toISOString();
const offer = (id = 1, extra = {}) => call(C.post, { user: u(id), params: { eventId: '9' }, body: { kind: 'OFFER', fromPlace: 'Salt Lake', departAt: depart, seats: 2, ...extra } });

test('only registered students see and use ride share', async () => {
  reset();
  const l = await call(C.list, { user: u(3), params: { eventId: '9' } });
  assert.strictEqual(l.allowed, false);
  await assert.rejects(offer(3), (e) => status(e) === 403);
});

test('posting checks the leaving time and limits active posts', async () => {
  reset();
  await assert.rejects(offer(1, { departAt: new Date(Date.now() - day).toISOString() }), (e) => status(e) === 400);
  await assert.rejects(offer(1, { departAt: new Date(Date.now() + 9 * day).toISOString() }), (e) => status(e) === 400);
  await offer(); await offer(); await offer();
  await assert.rejects(offer(), (e) => status(e) === 429);
});

test('a want post always needs exactly one seat', async () => {
  reset();
  const r = await call(C.post, { user: u(2), params: { eventId: '9' }, body: { kind: 'WANT', fromPlace: 'Howrah', departAt: depart, seats: 5 } });
  assert.strictEqual(r.ride.seats, 1);
});

test('others see only a first name and no contact until matched', async () => {
  reset(); await offer();
  const l = await call(C.list, { user: u(2), params: { eventId: '9' } });
  assert.strictEqual(l.rides[0].poster.name, 'Ann');
  assert.strictEqual(l.rides[0].contact, null);
  assert.strictEqual(l.rides[0].requests, undefined);
});

test('request, accept and contact sharing between the matched pair only', async () => {
  reset(); await offer(1, { seats: 1 });
  await assert.rejects(call(C.request, { user: u(1), params: { id: '1' }, body: {} }), (e) => status(e) === 409);
  await call(C.request, { user: u(2), params: { id: '1' }, body: { message: 'Hi' } });
  await assert.rejects(call(C.request, { user: u(2), params: { id: '1' }, body: {} }), (e) => status(e) === 409);
  const mineBefore = await call(C.list, { user: u(1), params: { eventId: '9' } });
  assert.strictEqual(mineBefore.rides[0].requests[0].contact, null);
  await assert.rejects(call(C.answer, { user: u(2), params: { id: '1' }, body: { action: 'accept' } }), (e) => status(e) === 404);
  await call(C.answer, { user: u(1), params: { id: '1' }, body: { action: 'accept' } });
  assert.strictEqual(rides[0].status, 'FULL');
  const rider = await call(C.list, { user: u(2), params: { eventId: '9' } });
  assert.strictEqual(rider.rides[0].contact.phone, '111');
  const driver = await call(C.list, { user: u(1), params: { eventId: '9' } });
  assert.strictEqual(driver.rides[0].requests[0].contact.phone, '222');
});

test('a full ride takes no more requests, and a rider backing out frees the seat', async () => {
  reset(); regs[4] = 'REGISTERED'; U[4] = { name: 'Di Pal', email: 'd@u.edu' };
  await offer(1, { seats: 1 });
  await call(C.request, { user: u(2), params: { id: '1' }, body: {} });
  await call(C.answer, { user: u(1), params: { id: '1' }, body: { action: 'accept' } });
  await assert.rejects(call(C.request, { user: u(4), params: { id: '1' }, body: {} }), (e) => status(e) === 404);
  await call(C.withdrawRequest, { user: u(2), params: { id: '1' } });
  assert.strictEqual(rides[0].status, 'OPEN');
  assert.ok(notified.some((n) => /backed out/.test(n.p.title)));
});

test('declining and cancelling the post notify the other people', async () => {
  reset(); await offer();
  await call(C.request, { user: u(2), params: { id: '1' }, body: {} });
  await call(C.answer, { user: u(1), params: { id: '1' }, body: { action: 'decline' } });
  assert.strictEqual(reqs[0].status, 'DECLINED');
  await assert.rejects(call(C.cancelPost, { user: u(2), params: { id: '1' } }), (e) => status(e) === 404);
  await call(C.cancelPost, { user: u(1), params: { id: '1' } });
  assert.strictEqual(rides[0].status, 'CANCELLED');
});
