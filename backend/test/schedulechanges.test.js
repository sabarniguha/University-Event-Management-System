const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const t0 = new Date('2026-12-20T05:00:00Z'); const t1 = new Date('2026-12-21T06:00:00Z'); const end = new Date('2026-12-21T09:00:00Z');
let events = []; let regs = []; let change = null; let reg = { id: 4, status: 'REGISTERED' }; let payment = null; let claimOk = true; let refundFails = false;
const created = []; const snaps = []; const notified = []; const adminAlerts = []; const status = {}; const cancelled = []; const refunded = [];
const prismaStub = {
  event: { findMany: async () => events, findUnique: async () => ({ id: 1, title: 'Fest' }) },
  eventScheduleSnapshot: { upsert: async (a) => snaps.push(a.create), update: async () => ({}) },
  eventScheduleChange: { create: async (a) => created.push(a.data), findFirst: async () => change },
  registration: { findMany: async () => regs, findUnique: async () => reg, updateMany: async (a) => { cancelled.push(a.where.id); return { count: 1 }; } },
  attendance: { deleteMany: async () => ({}) },
  payment: { findFirst: async () => payment, updateMany: async () => ({ count: claimOk ? 1 : 0 }), update: async (a) => { status.final = a.data.status; return {}; } },
  $transaction: async (fn) => fn(prismaStub),
};
stub('utils/prismaClient.js', prismaStub);
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }), notifyAdmins: async (d, p) => { adminAlerts.push(p); } });
stub('utils/razorpay.js', { refund: async (id) => { if (refundFails) throw new Error('boom'); refunded.push(id); } });
stub('utils/emailUsers.js', { emailUsers: () => {} });
stub('utils/audit.js', { audit: async () => {} });
stub('utils/waitlist.js', { promoteWaitlist: async () => {} });
const W = require(R('utils/scheduleWatch.js'));
const C = require(R('controllers/scheduleChangeController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const status4 = (e) => e.status || e.statusCode;
const ev = (o) => ({ id: 1, title: 'Fest', startsAt: t0, endsAt: end, venue: 'Hall A', fee: 10000, scheduleSnapshot: { startsAt: t0, endsAt: end, venue: 'Hall A' }, ...o });

test('only real moves count as a schedule change', () => {
  assert.strictEqual(W.isChange({ startsAt: t0, endsAt: end, venue: 'Hall A' }, ev()), false);
  assert.strictEqual(W.isChange({ startsAt: t0, endsAt: end, venue: 'Hall A' }, ev({ startsAt: t1 })), true);
  assert.strictEqual(W.isChange({ startsAt: t0, endsAt: end, venue: 'Hall A' }, ev({ venue: 'Hall B' })), true);
  assert.strictEqual(W.isChange({ startsAt: t0, endsAt: end, venue: 'Hall A' }, ev({ venue: ' Hall A ' })), false);
});

test('free cancellation lasts 3 days but never past the new start', () => {
  const now = new Date('2026-12-10T00:00:00Z');
  assert.strictEqual(W.freeUntilFor(now, new Date('2026-12-30T00:00:00Z')).toISOString(), '2026-12-13T00:00:00.000Z');
  assert.strictEqual(W.freeUntilFor(now, new Date('2026-12-11T00:00:00Z')).toISOString(), '2026-12-11T00:00:00.000Z');
});

test('the first look stores the schedule silently; a later move is recorded and registered students are told what changed', async () => {
  events = [ev({ scheduleSnapshot: null })];
  assert.strictEqual((await W.watchSchedules(new Date('2026-12-10T00:00:00Z'))).changes, 0);
  assert.strictEqual(snaps.length, 1);
  assert.strictEqual(notified.length, 0);
  events = [ev({ startsAt: t1, venue: 'Hall B' })]; regs = [{ userId: 3 }, { userId: 5 }];
  const run = await W.watchSchedules(new Date('2026-12-10T00:00:00Z'));
  assert.strictEqual(run.changes, 1);
  assert.ok(/CHANGED/.test(run.report[0].result));
  assert.strictEqual(created[0].oldVenue, 'Hall A');
  assert.strictEqual(created[0].newVenue, 'Hall B');
  assert.deepStrictEqual(notified[0].ids, [3, 5]);
  assert.ok(/Venue: Hall A to Hall B/.test(notified[0].p.message));
  assert.ok(/full refund/.test(notified[0].p.message));
});

test('a registered student may cancel for free within the window and is refunded in full', async () => {
  change = { id: 1, changedAt: new Date(), freeUntil: new Date(Date.now() + 86400000), oldStartsAt: t0, oldEndsAt: end, oldVenue: 'A', newStartsAt: t1, newEndsAt: end, newVenue: 'B' };
  const info = await call(C.forEvent, { params: { eventId: '1' }, user: { id: 3, role: 'STUDENT' } });
  assert.strictEqual(info.canFreeCancel, true);
  payment = { id: 8, paymentId: 'pay_8', amount: 10000 };
  const r = await call(C.freeCancel, { params: { eventId: '1' }, user: { id: 3, role: 'STUDENT' } });
  assert.deepStrictEqual(r, { cancelled: true, refund: 'REFUNDED' });
  assert.deepStrictEqual(refunded, ['pay_8']);
  assert.deepStrictEqual(cancelled, [4]);
});

test('a failed refund goes to the admins, and the window, seat and payment rules are enforced', async () => {
  refundFails = true; refunded.length = 0;
  const r = await call(C.freeCancel, { params: { eventId: '1' }, user: { id: 3, role: 'STUDENT' } });
  assert.strictEqual(r.refund, 'PENDING');
  assert.strictEqual(adminAlerts.length, 1);
  refundFails = false; payment = null;
  assert.strictEqual((await call(C.freeCancel, { params: { eventId: '1' }, user: { id: 3, role: 'STUDENT' } })).refund, 'NONE');
  change = { ...change, freeUntil: new Date(Date.now() - 1000) };
  await assert.rejects(call(C.freeCancel, { params: { eventId: '1' }, user: { id: 3, role: 'STUDENT' } }), (e) => status4(e) === 409);
  change = null;
  await assert.rejects(call(C.freeCancel, { params: { eventId: '1' }, user: { id: 3, role: 'STUDENT' } }), (e) => status4(e) === 409);
  change = { id: 1, changedAt: new Date(), freeUntil: new Date(Date.now() + 86400000) };
  reg = { id: 4, status: 'CANCELLED' };
  await assert.rejects(call(C.freeCancel, { params: { eventId: '1' }, user: { id: 3, role: 'STUDENT' } }), (e) => status4(e) === 409);
});
