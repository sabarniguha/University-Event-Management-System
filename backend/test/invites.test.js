const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const future = new Date(Date.now() + 86400000);
let event = { id: 1, title: 'Fest', status: 'PUBLISHED', startsAt: future };
const going = new Set([1]); let friend = { id: 2 }; let sentCount = 0; let existing = null; const created = []; const notes = [];
stub('utils/prismaClient.js', {
  event: { findUnique: async () => event },
  registration: { findUnique: async (a) => (going.has(a.where.eventId_userId.userId) ? { status: 'REGISTERED' } : null), findMany: async () => [{ userId: 2 }] },
  user: { findFirst: async () => friend, findMany: async () => [{ id: 2, name: 'Raj Roy' }] },
  eventInvite: {
    count: async () => sentCount, findUnique: async () => existing, create: async (a) => { created.push(a.data); },
    findMany: async (a) => (a.where.inviterId ? [{ id: 1, inviteeId: 2 }] : []),
  },
});
stub('utils/notify.js', { notify: async (p, ids, n) => { notes.push([ids, n]); } });
const C = require(R('controllers/inviteController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const status = (e) => e.status || e.statusCode;
const me = { id: 1, name: 'Asha Rao', email: 'asha@uni.edu', role: 'STUDENT' };
const req = (email) => ({ params: { eventId: '1' }, user: me, body: { email } });

test('inviting a friend notifies them once and answers the same whether or not the email exists', async () => {
  const a = await call(C.invite, req('raj@uni.edu'));
  assert.strictEqual(created.length, 1);
  assert.strictEqual(notes[0][1].title, 'Asha R. invited you');
  existing = { id: 5 }; await call(C.invite, req('raj@uni.edu'));
  assert.strictEqual(created.length, 1); // no duplicate
  existing = null; friend = null;
  const b = await call(C.invite, req('nobody@uni.edu'));
  assert.deepStrictEqual(a, b);
  assert.strictEqual(created.length, 1);
});

test('rules: must be going yourself, not your own email, event not started, and a limit', async () => {
  going.delete(1);
  await assert.rejects(call(C.invite, req('raj@uni.edu')), (e) => status(e) === 403);
  going.add(1);
  await assert.rejects(call(C.invite, req('asha@uni.edu')), (e) => status(e) === 400);
  sentCount = 10;
  await assert.rejects(call(C.invite, req('raj@uni.edu')), (e) => status(e) === 400);
  sentCount = 0; event = { ...event, startsAt: new Date(Date.now() - 1000) };
  await assert.rejects(call(C.invite, req('raj@uni.edu')), (e) => status(e) === 400);
});

test('the event view shows who I invited and whether they are going, with short names', async () => {
  event = { ...event, startsAt: future };
  const r = await call(C.forEvent, { params: { eventId: '1' }, user: me });
  assert.deepStrictEqual(r.sent, [{ id: 1, name: 'Raj R.', going: true }]);
  assert.strictEqual(r.registered, true);
  assert.strictEqual(r.remaining, 9);
});
