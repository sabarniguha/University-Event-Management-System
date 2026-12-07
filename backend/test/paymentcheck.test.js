const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let row = { id: 1, userId: 3, orderId: 'order_1', status: 'CREATED' }; let items = []; const finalized = [];
stub('utils/prismaClient.js', { payment: { findUnique: async () => row } });
stub('controllers/paymentController.js', { finalizePayment: async (o, p) => { finalized.push([o, p]); return { status: 'PAID' }; } });
const real = require(R('utils/razorpayLookup.js'));
stub('utils/razorpayLookup.js', { ...real, enabled: () => true, orderPayments: async () => items });
const C = require(R('controllers/paymentCheckController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const status = (e) => e.status || e.statusCode;

test('outcome tells captured, authorized, failed and empty apart', () => {
  assert.deepStrictEqual(real.outcome([{ id: 'p1', status: 'failed' }, { id: 'p2', status: 'captured' }]), { result: 'PAID', paymentId: 'p2' });
  assert.strictEqual(real.outcome([{ id: 'p1', status: 'authorized' }]).result, 'AUTHORIZED');
  assert.strictEqual(real.outcome([{ id: 'p1', status: 'failed' }]).result, 'FAILED');
  assert.strictEqual(real.outcome([]).result, 'NONE');
});

test('a captured payment is completed, others are left alone', async () => {
  items = [{ id: 'pay_9', status: 'captured' }];
  const r = await call(C.check, { params: { id: '1' }, user: { id: 3, role: 'STUDENT' } });
  assert.strictEqual(r.result, 'PAID');
  assert.deepStrictEqual(finalized, [['order_1', 'pay_9']]);
  items = []; finalized.length = 0;
  const n = await call(C.check, { params: { id: '1' }, user: { id: 3, role: 'STUDENT' } });
  assert.strictEqual(n.result, 'NONE');
  assert.strictEqual(finalized.length, 0);
});

test('only the owner or an admin can check, and settled payments are not re-checked', async () => {
  await assert.rejects(call(C.check, { params: { id: '1' }, user: { id: 4, role: 'STUDENT' } }), (e) => status(e) === 404);
  const a = await call(C.check, { params: { id: '1' }, user: { id: 1, role: 'ADMIN' } });
  assert.strictEqual(a.result, 'NONE');
  row = { ...row, status: 'PAID' };
  const p = await call(C.check, { params: { id: '1' }, user: { id: 3, role: 'STUDENT' } });
  assert.deepStrictEqual(p, { result: 'PAID', changed: false });
});

test('only checkouts with a real payment attempt are listed as pending', async () => {
  const rows = [{ id: 1, orderId: 'o1' }, { id: 2, orderId: 'o2' }, { id: 3, orderId: 'o3' }];
  const byOrder = { o1: [], o2: [{ id: 'p', status: 'failed' }], o3: [{ id: 'q', status: 'captured' }] };
  const prisma = require(R('utils/prismaClient.js'));
  prisma.payment.findMany = async () => rows;
  const lk = require(R('utils/razorpayLookup.js'));
  lk.orderPayments = async (o) => byOrder[o];
  finalized.length = 0;
  const r = await call(C.attempted, { user: { id: 3, role: 'STUDENT' } });
  assert.deepStrictEqual(r.pending, [{ id: 2, result: 'FAILED' }]);
  assert.strictEqual(r.settled, 1);
  assert.deepStrictEqual(finalized, [['o3', 'q']]);
});

test('staff view lists only checkouts with a real attempt, scoped to the organiser', async () => {
  const prisma = require(R('utils/prismaClient.js'));
  let seen;
  prisma.payment.findMany = async (a) => { seen = a.where; return [{ id: 1, orderId: 'o1' }, { id: 2, orderId: 'o2' }]; };
  const lk = require(R('utils/razorpayLookup.js'));
  lk.orderPayments = async (o) => (o === 'o1' ? [] : [{ id: 'p', status: 'failed' }]);
  const r = await call(C.attemptedAll, { user: { id: 9, role: 'ORGANIZER' } });
  assert.deepStrictEqual(r.ids, [2]);
  assert.deepStrictEqual(seen.event, { organizerId: 9 });
  await call(C.attemptedAll, { user: { id: 1, role: 'ADMIN' } });
  assert.strictEqual(seen.event, undefined);
});
