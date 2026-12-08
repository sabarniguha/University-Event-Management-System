const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let rows = []; let failFor = null; let where; const claimed = new Set(); const refunded = []; const notified = []; const adminAlerts = []; const status = {};
stub('utils/prismaClient.js', { payment: {
  findMany: async (a) => { where = a.where; return rows; },
  updateMany: async (a) => { if (claimed.has(a.where.id)) return { count: 0 }; claimed.add(a.where.id); status[a.where.id] = 'NEEDS_REFUND'; return { count: 1 }; },
  update: async (a) => { status[a.where.id] = a.data.status; return {}; },
} });
stub('utils/razorpay.js', { enabled: () => true, refund: async (id) => { if (id === failFor) throw new Error('boom'); refunded.push(id); } });
stub('utils/notify.js', { notify: async (d, ids) => notified.push(ids), notifyAdmins: async (d, p) => adminAlerts.push(p) });
stub('utils/emailUsers.js', { emailUsers: () => {} });
const J = require(R('utils/cancelledEventRefunds.js'));
const pay = (id, pid) => ({ id, userId: id + 10, amount: 10000, paymentId: pid, event: { id: 1, title: 'Fest' } });

test('only paid payments of cancelled events past the grace period are looked up', async () => {
  rows = [];
  const now = new Date('2026-12-08T10:00:00Z');
  await J.refundCancelledEvents(now);
  assert.strictEqual(where.status, 'PAID');
  assert.strictEqual(where.event.status, 'CANCELLED');
  assert.strictEqual(where.event.updatedAt.lte.getTime(), now.getTime() - J.GRACE_MS);
});

test('every paid student is refunded once and told; a Razorpay failure goes to the admins', async () => {
  rows = [pay(1, 'pay_1'), pay(2, 'pay_2'), pay(3, 'pay_3')];
  failFor = 'pay_2';
  const r = await J.refundCancelledEvents();
  assert.strictEqual(r.refunded, 2);
  assert.deepStrictEqual(refunded, ['pay_1', 'pay_3']);
  assert.strictEqual(status[1], 'REFUNDED');
  assert.strictEqual(status[2], 'NEEDS_REFUND');
  assert.strictEqual(notified.length, 2);
  assert.strictEqual(adminAlerts.length, 1);
  refunded.length = 0;
  assert.strictEqual((await J.refundCancelledEvents()).refunded, 0); // already claimed, never refunded twice
  assert.strictEqual(refunded.length, 0);
});
