const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const future = new Date(Date.now() + 5 * 86400e3);
let payment; let existingOpen = null; let rr; let claimCount = 1; const refunded = []; const notified = []; const regUpdates = [];
const prismaStub = {
  payment: {
    findUnique: async () => payment,
    updateMany: async () => ({ count: claimCount }),
    update: async (a) => { payment = { ...payment, ...a.data }; return payment; },
  },
  refundRequest: {
    findFirst: async () => existingOpen,
    create: async (a) => ({ id: 1, status: 'PENDING', createdAt: new Date(), decisionNote: null, decidedAt: null, payment: { amount: payment.amount, status: payment.status }, event: { id: 1, title: 'Fest' }, ...a.data }),
    findUnique: async () => rr,
    update: async () => ({}),
    updateMany: async () => ({ count: 1 }),
  },
  registration: { findUnique: async () => ({ id: 4, status: 'REGISTERED' }), update: async (a) => regUpdates.push(a) },
  attendance: { deleteMany: async () => ({}) },
  $transaction: async (fn) => fn(prismaStub),
};
prismaStub.__proto__ = {};
stub('utils/prismaClient.js', prismaStub);
stub('utils/razorpay.js', { refund: async (id) => { refunded.push(id); } });
stub('utils/access.js', { loadManagedEvent: async (eventId, user) => { if (user.id === 99) { const e = new Error('no'); e.status = 403; throw e; } return {}; } });
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }), notifyAdmins: async (d, p) => notified.push({ admins: true, p }) });
stub('utils/emailUsers.js', { emailUsers: () => {} });
stub('utils/audit.js', { audit: async () => {} });
stub('utils/waitlist.js', { promoteWaitlist: async () => {} });
const U = require(R('utils/refundRequests.js'));
const C = require(R('controllers/refundRequestController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const status = (e) => e.status || e.statusCode;
const student = { id: 3, role: 'STUDENT', name: 'Asha' };

test('canRequest needs a paid payment, the event setting on and an event that has not ended', () => {
  const ev = { allowRefundRequests: true, endsAt: future };
  assert.strictEqual(U.canRequest({ status: 'PAID' }, ev), true);
  assert.strictEqual(U.canRequest({ status: 'REFUNDED' }, ev), false);
  assert.strictEqual(U.canRequest({ status: 'PAID' }, { ...ev, allowRefundRequests: false }), false);
  assert.strictEqual(U.canRequest({ status: 'PAID' }, { ...ev, endsAt: new Date(Date.now() - 1000) }), false);
});

test('a student can request when the event allows it, but not twice or for someone else', async () => {
  payment = { id: 10, userId: 3, eventId: 1, amount: 50000, status: 'PAID', event: { id: 1, title: 'Fest', organizerId: 9, allowRefundRequests: true, endsAt: future } };
  const r = await call(C.create, { user: student, body: { paymentId: 10, reason: 'I fell ill' } });
  assert.strictEqual(r.request.amount, 500);
  assert.deepStrictEqual(notified[0].ids, [9]);
  assert.ok(notified.some((n) => n.admins && /Refund request/.test(n.p.title)));
  existingOpen = { id: 5 };
  await assert.rejects(call(C.create, { user: student, body: { paymentId: 10, reason: 'I fell ill' } }), (e) => status(e) === 409);
  existingOpen = null;
  await assert.rejects(call(C.create, { user: { ...student, id: 4 }, body: { paymentId: 10, reason: 'I fell ill' } }), (e) => status(e) === 404);
  payment.event.allowRefundRequests = false;
  await assert.rejects(call(C.create, { user: student, body: { paymentId: 10, reason: 'I fell ill' } }), (e) => status(e) === 403);
});

test('an organiser approving flags the payment for the admins and does not send money', async () => {
  payment = { id: 10, userId: 3, amount: 50000, status: 'PAID', paymentId: 'pay_1', registrationId: 4 };
  rr = { id: 1, userId: 3, eventId: 1, paymentId: 10, status: 'PENDING', payment, event: { title: 'Fest', startsAt: future } };
  notified.length = 0; refunded.length = 0;
  const r = await call(C.decide, { params: { id: '1' }, user: { id: 9, role: 'ORGANIZER' }, body: { decision: 'APPROVE' } });
  assert.strictEqual(r.refund, 'PENDING');
  assert.strictEqual(refunded.length, 0);
  assert.ok(notified.some((n) => n.admins));
  assert.strictEqual(regUpdates.length, 1);
});

test('refunding an older payment does not cancel the seat held through a different payment', async () => {
  regUpdates.length = 0;
  payment = { id: 11, userId: 3, amount: 50000, status: 'PAID', paymentId: 'pay_old', registrationId: 2 };
  rr = { id: 2, userId: 3, eventId: 1, paymentId: 11, status: 'PENDING', payment, event: { title: 'Fest', startsAt: future } };
  await call(C.decide, { params: { id: '2' }, user: { id: 9, role: 'ORGANIZER' }, body: { decision: 'APPROVE' } });
  assert.strictEqual(regUpdates.length, 0);
});

test('an admin approving sends the refund through Razorpay', async () => {
  payment = { id: 10, userId: 3, amount: 50000, status: 'PAID', paymentId: 'pay_1' };
  rr = { id: 1, userId: 3, eventId: 1, paymentId: 10, status: 'PENDING', payment, event: { title: 'Fest', startsAt: future } };
  const r = await call(C.decide, { params: { id: '1' }, user: { id: 1, role: 'ADMIN' }, body: { decision: 'APPROVE' } });
  assert.strictEqual(r.refund, 'REFUNDED');
  assert.deepStrictEqual(refunded, ['pay_1']);
});

test('declining, double decisions, already-refunded payments and non-managers are handled', async () => {
  rr = { id: 1, userId: 3, eventId: 1, paymentId: 10, status: 'PENDING', payment, event: { title: 'Fest', startsAt: future } };
  const r = await call(C.decide, { params: { id: '1' }, user: { id: 9, role: 'ORGANIZER' }, body: { decision: 'DECLINE', note: 'Too late' } });
  assert.strictEqual(r.status, 'DECLINED');
  rr.status = 'APPROVED';
  await assert.rejects(call(C.decide, { params: { id: '1' }, user: { id: 9, role: 'ORGANIZER' }, body: { decision: 'DECLINE' } }), (e) => status(e) === 409);
  rr.status = 'PENDING'; claimCount = 0;
  await assert.rejects(call(C.decide, { params: { id: '1' }, user: { id: 1, role: 'ADMIN' }, body: { decision: 'APPROVE' } }), (e) => status(e) === 409);
  claimCount = 1;
  await assert.rejects(call(C.decide, { params: { id: '1' }, user: { id: 99, role: 'ORGANIZER' }, body: { decision: 'APPROVE' } }), (e) => status(e) === 403);
});

test('an approved request shows as refunded once the payment is refunded', () => {
  assert.strictEqual(U.display({ status: 'APPROVED', payment: { status: 'REFUNDED' } }), 'REFUNDED');
  assert.strictEqual(U.display({ status: 'APPROVED', payment: { status: 'NEEDS_REFUND' } }), 'APPROVED');
});
