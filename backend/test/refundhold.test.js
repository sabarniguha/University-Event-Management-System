const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let rows = [];
stub('utils/prismaClient.js', { refundRequest: { findMany: async () => rows } });
const H = require(R('utils/refundHold.js'));
const run = (user, eventId) => new Promise((resolve) => H.blockWhileRefundOpen({ user, params: { eventId } }, {}, (e) => resolve(e)));

test('an open refund request blocks a student from registering or paying again', async () => {
  rows = [{ status: 'PENDING', payment: { status: 'PAID' } }];
  const e = await run({ id: 3, role: 'STUDENT' }, '5');
  assert.strictEqual(e.status, 409);
  rows = [{ status: 'APPROVED', payment: { status: 'NEEDS_REFUND' } }];
  assert.ok(await run({ id: 3, role: 'STUDENT' }, '5'));
});

test('declined, refunded or no requests do not block, and other roles pass through', async () => {
  rows = [{ status: 'APPROVED', payment: { status: 'REFUNDED' } }];
  assert.strictEqual(await run({ id: 3, role: 'STUDENT' }, '5'), undefined);
  rows = [];
  assert.strictEqual(await run({ id: 3, role: 'STUDENT' }, '5'), undefined);
  rows = [{ status: 'PENDING', payment: { status: 'PAID' } }];
  assert.strictEqual(await run({ id: 1, role: 'ADMIN' }, '5'), undefined);
});
