const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const future = new Date(Date.now() + 5 * 86400e3);
let event = { id: 1, title: 'Fest', status: 'PUBLISHED', endsAt: future }; let reg = { status: 'REGISTERED' }; let existing = null; let upserted; let due = []; const claimedIds = new Set(); const notified = [];
stub('utils/prismaClient.js', {
  event: { findUnique: async () => event },
  registration: { findUnique: async () => reg },
  user: { findUnique: async (a) => (a.where.email === 'asha@u.edu' ? { id: 3, role: 'STUDENT' } : a.where.email === 'boss@u.edu' ? { id: 1, role: 'ADMIN' } : null) },
  eventCapsule: {
    findUnique: async () => existing,
    upsert: async (a) => { upserted = a; return { id: 1, event: { id: 1, title: 'Fest' }, deliveredAt: null, createdAt: new Date(), ...a.create }; },
    deleteMany: async () => ({}),
    findMany: async () => due,
    updateMany: async (a) => { if (claimedIds.has(a.where.id)) return { count: 0 }; claimedIds.add(a.where.id); return { count: 1 }; },
  },
});
stub('utils/audit.js', { audit: async () => {} });
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }) });
const U = require(R('utils/capsules.js'));
const C = require(R('controllers/capsuleController.js'));
const J = require(R('utils/capsuleJob.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const status = (e) => e.status || e.statusCode;
const req = (extra = {}) => ({ user: { id: 3, role: 'STUDENT' }, params: { eventId: '1' }, ...extra });

test('delivery is 10 am India time, 30 days after the event ends', () => {
  const d = U.deliverAtFor(new Date('2026-12-26T05:00:00Z')); // 10:30 am IST on 26 Dec
  assert.strictEqual(d.toISOString(), '2027-01-25T04:30:00.000Z'); // 10:00 am IST on 25 Jan
});

test('sealed capsules never reveal their text, delivered ones do', () => {
  assert.strictEqual(U.view({ id: 1, message: 'secret', deliveredAt: null }).message, null);
  assert.strictEqual(U.view({ id: 1, message: 'secret', deliveredAt: new Date() }).message, 'secret');
});

test('only a student holding a seat for an upcoming event can seal a capsule', async () => {
  const r = await call(C.save, req({ body: { message: 'Remember how nervous you were.' } }));
  assert.strictEqual(r.capsule.delivered, false);
  assert.strictEqual(r.capsule.message, null);
  assert.ok(upserted.create.deliverAt > future);
  reg = { status: 'CANCELLED' };
  await assert.rejects(call(C.save, req({ body: { message: 'Remember how nervous you were.' } })), (e) => status(e) === 403);
  reg = { status: 'REGISTERED' };
  event = { ...event, endsAt: new Date(Date.now() - 1000) };
  await assert.rejects(call(C.save, req({ body: { message: 'Remember how nervous you were.' } })), (e) => status(e) === 403);
  event = { ...event, endsAt: future };
  existing = { deliveredAt: new Date() };
  await assert.rejects(call(C.save, req({ body: { message: 'Remember how nervous you were.' } })), (e) => status(e) === 409);
  existing = null;
  await assert.rejects(call(C.save, req({ body: { message: 'hi' } })));
});

test('due capsules are delivered once as a notification', async () => {
  due = [{ id: 1, userId: 3, message: 'Be proud.', event: { id: 1, title: 'Fest' } }];
  assert.strictEqual((await J.deliverDueCapsules()).delivered, 1);
  assert.deepStrictEqual(notified[0].ids, [3]);
  assert.ok(/Be proud/.test(notified[0].p.message));
  assert.strictEqual((await J.deliverDueCapsules()).delivered, 0); // already claimed
});

test('the admin test tool delivers one student\'s sealed capsules and nothing else', async () => {
  due = [{ id: 9, userId: 3, message: 'Hello me.', event: { id: 1, title: 'Fest' } }];
  const r = await call(C.testDeliver, { user: { id: 1, role: 'ADMIN' }, body: { email: 'Asha@U.edu' } });
  assert.deepStrictEqual(r, { delivered: 1 });
  await assert.rejects(call(C.testDeliver, { user: { id: 1, role: 'ADMIN' }, body: { email: 'boss@u.edu' } }), (e) => status(e) === 404);
  await assert.rejects(call(C.testDeliver, { user: { id: 1, role: 'ADMIN' }, body: { email: 'nobody@u.edu' } }), (e) => status(e) === 404);
});
