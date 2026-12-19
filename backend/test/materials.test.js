const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const M = require(R('utils/materials.js'));

test('only plain web links are accepted', () => {
  assert.ok(M.safeUrl('https://drive.google.com/file/d/1/view'));
  assert.ok(M.safeUrl('http://example.com/a'));
  for (const bad of ['javascript:alert(1)', 'data:text/html,hi', 'ftp://x.com/a', 'https://user:pw@x.com/a', 'not a link', '', 'https://' + 'a'.repeat(600) + '.com']) assert.strictEqual(M.safeUrl(bad), null, bad);
});

test('parseItem needs a title and link and defaults the kind', () => {
  assert.ok(M.parseItem({ title: 'a', url: 'https://x.com/y' }).error);
  assert.ok(M.parseItem({ title: 'Slides', url: 'nope' }).error);
  const ok = M.parseItem({ title: ' Day 1 slides ', url: 'https://x.com/y', kind: 'WEIRD', note: ' hi ' });
  assert.strictEqual(ok.data.kind, 'LINK');
  assert.strictEqual(ok.data.title, 'Day 1 slides');
  assert.strictEqual(M.parseItem({ title: 'Talk', url: 'https://x.com/y', kind: 'VIDEO' }).data.kind, 'VIDEO');
});

let rows, regs, notified;
const reset = () => { rows = []; regs = { 1: 'REGISTERED', 2: 'CANCELLED' }; notified = []; };
reset();
const event = { id: 5, title: 'Talk', organizerId: 3, status: 'PUBLISHED' };
stub('utils/prismaClient.js', {
  event: { findUnique: async () => event },
  registration: { findUnique: async (a) => (regs[a.where.eventId_userId.userId] ? { status: regs[a.where.eventId_userId.userId] } : null), findMany: async () => [{ userId: 1 }] },
  eventMaterial: {
    findMany: async () => rows.slice().reverse(), count: async () => rows.length,
    create: async (a) => { const r = { id: rows.length + 1, createdAt: new Date(), ...a.data }; rows.push(r); return r; },
    findUnique: async (a) => rows.find((r) => r.id === a.where.id) || null,
    delete: async (a) => { rows = rows.filter((r) => r.id !== a.where.id); return {}; },
  },
});
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }), notifyAdmins: async () => {} });
const C = require(R('controllers/materialController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const code = (e) => e.status || e.statusCode;
const P = { eventId: '5' };
const org = { id: 3, role: 'ORGANIZER' };

test('organiser adds, seat holders see it and are told, others see nothing', async () => {
  reset();
  await call(C.add, { user: org, params: P, body: { title: 'Slides', url: 'https://x.com/s', kind: 'SLIDES' } });
  assert.deepStrictEqual(notified[0].ids, [1]);
  const seat = await call(C.list, { user: { id: 1, role: 'STUDENT' }, params: P });
  assert.strictEqual(seat.items.length, 1); assert.strictEqual(seat.canManage, false);
  assert.strictEqual((await call(C.list, { user: { id: 2, role: 'STUDENT' }, params: P })).allowed, false);
  assert.strictEqual((await call(C.list, { user: { id: 8, role: 'STUDENT' }, params: P })).items.length, 0);
  const mgr = await call(C.list, { user: org, params: P });
  assert.strictEqual(mgr.canManage, true);
});

test('students and other organisers can not add or remove', async () => {
  reset();
  await assert.rejects(call(C.add, { user: { id: 1, role: 'STUDENT' }, params: P, body: { title: 'Slides', url: 'https://x.com/s' } }), (e) => code(e) === 403);
  await assert.rejects(call(C.add, { user: { id: 4, role: 'ORGANIZER' }, params: P, body: { title: 'Slides', url: 'https://x.com/s' } }), (e) => code(e) === 403);
  await call(C.add, { user: org, params: P, body: { title: 'Slides', url: 'https://x.com/s' } });
  await assert.rejects(call(C.remove, { user: { id: 1, role: 'STUDENT' }, params: { id: '1' } }), (e) => code(e) === 403);
  await call(C.remove, { user: org, params: { id: '1' } });
  assert.strictEqual(rows.length, 0);
});

test('a bad link is refused', async () => {
  reset();
  await assert.rejects(call(C.add, { user: org, params: P, body: { title: 'Slides', url: 'javascript:alert(1)' } }), (e) => code(e) === 400);
});
