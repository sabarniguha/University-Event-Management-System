const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const stub = (p, exports) => { const f = require.resolve(p); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const day = new Date(); day.setUTCDate(day.getUTCDate() + 3); day.setUTCHours(4, 30, 0, 0); // 10:00 campus time
const wd = ((day.getUTCDay() + 6) % 7) + 1;
const ev = (id, h) => ({ id, title: 'E' + id, venue: 'V', category: 'x', mode: 'OFFLINE', startsAt: new Date(day.getTime() + h * 3600000), endsAt: new Date(day.getTime() + (h + 1) * 3600000) });
stub(path.join(__dirname, '../src/utils/prismaClient'), {
  classSlot: { findMany: async () => [{ id: 1, userId: 5, weekday: wd, startMin: 600, endMin: 660, title: 'Maths' }] },
  registration: { findMany: async () => [] },
  event: { findMany: async () => [ev(1, 0), ev(2, 3)] },
});
const { fits } = require('../src/controllers/timetableController');
test('events overlapping a class are left out', async () => {
  let out; await fits({ user: { id: 5 } }, { json: (x) => { out = x; } }, (e) => { throw e; });
  assert.deepStrictEqual(out.events.map((e) => e.id), [2]);
  assert.strictEqual(out.skipped, 1);
});
