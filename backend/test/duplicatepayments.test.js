const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let rows = []; let recentOrder = null; const refunded = []; const set = []; const notified = [];
stub('utils/prismaClient.js', {
  payment: {
    findMany: async () => rows,
    updateMany: async (a) => ({ count: set.includes(a.where.id) ? 0 : (set.push(a.where.id), 1) }),
    update: async () => ({}),
    findFirst: async () => recentOrder,
  },
});
stub('utils/razorpay.js', { enabled: () => true, refund: async (id) => { refunded.push(id); } });
stub('utils/notify.js', { notify: async (d, ids) => notified.push(ids), notifyAdmins: async () => {} });
stub('utils/emailUsers.js', { emailUsers: () => {} });
const D = require(R('utils/duplicatePayments.js'));
const G = require(R('utils/orderGuard.js'));
const p = (id, reg, paid) => ({ id, userId: 3, eventId: 1, amount: 10000, paymentId: `pay_${id}`, registrationId: reg, paidAt: new Date(paid), createdAt: new Date(paid), event: { title: 'Fest' } });

test('only extra payments for the same seat are duplicates; payments for different seats are not', () => {
  const list = [p(1, 7, '2026-12-07T03:00:00Z'), p(2, 7, '2026-12-07T03:05:00Z'), p(3, 8, '2026-12-07T03:10:00Z'), p(4, null, '2026-12-07T03:11:00Z')];
  assert.deepStrictEqual(D.extras(list).map((x) => x.id), [2]);
});

test('duplicates are refunded once, keeping the first payment, and the student is told', async () => {
  rows = [p(1, 7, '2026-12-07T03:00:00Z'), p(2, 7, '2026-12-07T03:05:00Z'), p(3, 7, '2026-12-07T03:06:00Z')];
  const r = await D.refundDuplicates();
  assert.strictEqual(r.refunded, 2);
  assert.deepStrictEqual(refunded, ['pay_2', 'pay_3']);
  assert.strictEqual(notified.length, 2);
  refunded.length = 0;
  assert.strictEqual((await D.refundDuplicates()).refunded, 0); // already claimed
  assert.strictEqual(refunded.length, 0);
});

test('a second checkout started within minutes of the first is refused', async () => {
  recentOrder = { id: 9 };
  const run = (user) => new Promise((resolve) => G.blockParallelOrder({ user, params: { eventId: '1' } }, {}, (e) => resolve(e)));
  assert.strictEqual((await run({ id: 3, role: 'STUDENT' })).status, 409);
  recentOrder = null;
  assert.strictEqual(await run({ id: 3, role: 'STUDENT' }), undefined);
});
