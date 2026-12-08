const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let held = 0; let where;
stub('utils/prismaClient.js', { payment: { count: async (a) => { where = a.where; return held; } } });
const G = require(R('utils/deleteGuard.js'));
const run = () => new Promise((resolve) => G.blockDeleteWithPayments({ params: { id: '7' } }, {}, (e) => resolve(e)));

test('an event with paid payments can not be deleted', async () => {
  held = 2;
  const e = await run();
  assert.strictEqual(e.status, 409);
  assert.deepStrictEqual(where, { eventId: 7, status: { in: ['PAID', 'NEEDS_REFUND'] } });
});

test('an event without held payments can be deleted', async () => {
  held = 0;
  assert.strictEqual(await run(), undefined);
});
