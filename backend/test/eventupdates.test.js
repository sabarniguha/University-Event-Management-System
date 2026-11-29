const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let event = { id: 1, status: 'PUBLISHED' };
stub('utils/prismaClient.js', {
  event: { findUnique: async () => event },
  eventUpdate: { findMany: async (a) => { assert.deepStrictEqual(a.orderBy, { createdAt: 'desc' }); return [{ id: 5, subject: 'Venue changed', message: 'Room 204', authorName: 'Org', createdAt: new Date(0), eventId: 1 }]; } },
});
const { list } = require(R('controllers/eventUpdateController.js'));
const call = (id) => new Promise((resolve, reject) => list({ params: { eventId: id } }, { json: resolve }, reject));

test('public timeline lists updates for a published event without leaking extra fields', async () => {
  const r = await call('1');
  assert.deepStrictEqual(Object.keys(r.updates[0]).sort(), ['author', 'createdAt', 'id', 'message', 'subject']);
});

test('draft events have no public timeline', async () => {
  event = { id: 1, status: 'DRAFT' };
  await assert.rejects(call('1'), (e) => e.status === 404 || e.statusCode === 404);
});
