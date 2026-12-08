const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const claimed = new Set(); const refunded = []; const status = {}; let closed = [];
const ev = { id: 1, title: 'Fest' };
const pays = [
  { id: 1, userId: 3, eventId: 1, amount: 10000, paymentId: 'pay_1', event: ev },
  { id: 2, userId: 4, eventId: 1, amount: 10000, paymentId: 'pay_2', event: ev },
  { id: 3, userId: 5, eventId: 1, amount: 20000, paymentId: 'pay_3', event: ev },
];
stub('utils/prismaClient.js', {
  registration: { findMany: async () => [{ eventId: 1, userId: 3 }, { eventId: 1, userId: 4 }] }, // user 5 still holds a seat
  payment: {
    findMany: async () => pays,
    updateMany: async (a) => { if (claimed.has(a.where.id)) return { count: 0 }; claimed.add(a.where.id); return { count: 1 }; },
    update: async (a) => { status[a.where.id] = a.data.status; return {}; },
  },
  refundRequest: { updateMany: async (a) => { closed.push(a.where.paymentId); return {}; } },
});
stub('utils/razorpay.js', { enabled: () => true, refund: async (id) => { if (id === 'pay_2') throw new Error('boom'); refunded.push(id); } });
stub('utils/notify.js', { notify: async () => {} });
stub('utils/emailUsers.js', { emailUsers: () => {} });
stub('utils/audit.js', { audit: async () => {} });
const C = require(R('controllers/bulkRefundController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));

test('summary counts only payments of students who no longer hold a seat', async () => {
  const r = await call(C.summary, { user: { id: 1, role: 'ADMIN' } });
  assert.deepStrictEqual(r.events, [{ eventId: 1, title: 'Fest', count: 2, amount: 20000 }]);
});

test('refund all refunds those students once, counts failures and closes their open requests', async () => {
  const r = await call(C.refundEvent, { params: { eventId: '1' }, user: { id: 1, role: 'ADMIN' } });
  assert.deepStrictEqual(r, { refunded: 1, failed: 1 });
  assert.deepStrictEqual(refunded, ['pay_1']);
  assert.strictEqual(status[1], 'REFUNDED');
  assert.deepStrictEqual(closed, [1]);
  const again = await call(C.refundEvent, { params: { eventId: '1' }, user: { id: 1, role: 'ADMIN' } });
  assert.deepStrictEqual(again, { refunded: 0, failed: 0 }); // both already claimed
});
