const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let event = { id: 1, status: 'PUBLISHED', organizerId: 7, endsAt: new Date(Date.now() - 1000) };
let saved = null;
stub('utils/prismaClient.js', {
  event: { findUnique: async () => event },
  eventRecap: {
    findUnique: async () => null, upsert: async (a) => { saved = a; return { summary: a.update.summary, highlights: a.update.highlights }; },
    findMany: async () => [{ summary: 'x'.repeat(300), highlights: ['a', 'b', 'c'], event: { id: 1, title: 'Fest', category: 'Cultural', endsAt: new Date(0) } }],
  },
  eventAsset: { findMany: async () => [{ eventId: 1, url: '/api/media/3' }, { eventId: 1, url: '/api/media/4' }] },
  attendance: { findMany: async () => [{ registration: { eventId: 1 } }, { registration: { eventId: 1 } }] },
  feedback: { groupBy: async () => [{ eventId: 1, _avg: { rating: 4.26 }, _count: { _all: 3 } }] },
});
stub('utils/access.js', { canManageEvent: (u, e) => u.role === 'ADMIN' || e.organizerId === u.id, loadManagedEvent: async (id, u) => { if (u.id !== 7 && u.role !== 'ADMIN') { const e = new Error('no'); e.status = 403; throw e; } return event; } });
stub('utils/audit.js', { audit: async () => {} });
const C = require(R('controllers/recapController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));

test('only managers of a finished, published event may edit the recap', async () => {
  assert.strictEqual((await call(C.get, { params: { eventId: '1' }, user: { id: 7, role: 'ORGANIZER' } })).canEdit, true);
  assert.strictEqual((await call(C.get, { params: { eventId: '1' }, user: { id: 8, role: 'STUDENT' } })).canEdit, false);
  assert.strictEqual((await call(C.get, { params: { eventId: '1' } })).canEdit, false);
});

test('saving cleans the text and refuses an unfinished event', async () => {
  await call(C.save, { params: { eventId: '1' }, user: { id: 7, name: 'Org', role: 'ORGANIZER' }, body: { summary: 'It was a great evening with many performances.', highlights: ['300 people came'] } });
  assert.deepStrictEqual(saved.update.highlights, ['300 people came']);
  event = { ...event, endsAt: new Date(Date.now() + 100000) };
  await assert.rejects(call(C.save, { params: { eventId: '1' }, user: { id: 7, role: 'ORGANIZER' }, body: { summary: 'It was a great evening with many performances.' } }), (e) => (e.status || e.statusCode) === 400);
});

test('recent recaps carry cover photo, turnout and rating, with the summary trimmed', async () => {
  const r = await call(C.recent, {});
  assert.deepStrictEqual([r.recaps[0].cover, r.recaps[0].attended, r.recaps[0].rating, r.recaps[0].summary.length, r.recaps[0].highlights.length], ['/api/media/3', 2, 4.3, 220, 2]);
});
