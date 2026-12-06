const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const created = []; const notified = []; let stored = null;
stub('utils/prismaClient.js', {
  event: { findUnique: async (a) => (a.where.id === 5 ? { id: 5 } : null) },
  issueReport: {
    create: async (a) => { const r = { id: 1, status: 'OPEN', adminNote: null, resolvedAt: null, createdAt: new Date(), event: null, ...a.data }; created.push(r); return r; },
    findUnique: async () => stored,
    update: async (a) => ({ ...stored, ...a.data, event: null, user: { name: 'Asha', email: 'a@u.edu', role: 'STUDENT', department: 'CSE' } }),
  },
});
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }), notifyAdmins: async (d, p) => notified.push({ admins: true, p }) });
stub('utils/audit.js', { audit: async () => {} });
const I = require(R('utils/issues.js'));
const C = require(R('controllers/issueController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const status = (e) => e.status || e.statusCode;

test('anonymous reports hide the sender from admins, named ones show them', () => {
  const base = { id: 1, category: 'SAFETY', subject: 's', details: 'd', status: 'OPEN', user: { name: 'Asha', email: 'a@u.edu', role: 'STUDENT' } };
  assert.strictEqual(I.forAdmin({ ...base, anonymous: true }).reporter, null);
  assert.strictEqual(I.forAdmin({ ...base, anonymous: false }).reporter.name, 'Asha');
  assert.strictEqual(I.forAdmin(base).urgent, true);
  assert.strictEqual(I.forAdmin({ ...base, category: 'TECHNICAL' }).urgent, false);
});

test('creating a report saves it for the signed-in user and alerts admins', async () => {
  const r = await call(C.create, { user: { id: 3 }, body: { category: 'HARASSMENT', subject: 'Rude volunteer', details: 'A volunteer shouted at me at the gate.', anonymous: true, eventId: 5 } });
  assert.strictEqual(created[0].userId, 3);
  assert.strictEqual(created[0].anonymous, true);
  assert.strictEqual(r.report.anonymous, true);
  assert.ok(notified.some((n) => n.admins && /Urgent/.test(n.p.title)));
});

test('rejects short details, unknown categories and unknown events', async () => {
  await assert.rejects(call(C.create, { user: { id: 3 }, body: { category: 'SAFETY', subject: 'Hi there', details: 'short' } }));
  await assert.rejects(call(C.create, { user: { id: 3 }, body: { category: 'NOPE', subject: 'Hello', details: 'long enough text here' } }));
  await assert.rejects(call(C.create, { user: { id: 3 }, body: { category: 'OTHER', subject: 'Hello', details: 'long enough text here', eventId: 99 } }), (e) => status(e) === 404);
});

test('an admin update sets resolved time and tells the sender', async () => {
  stored = { id: 1, userId: 3, subject: 'Rude volunteer', status: 'OPEN' };
  notified.length = 0;
  const r = await call(C.update, { params: { id: '1' }, user: { id: 1, role: 'ADMIN' }, body: { status: 'RESOLVED', adminNote: 'Spoke to the volunteer.' } });
  assert.strictEqual(r.report.status, 'RESOLVED');
  assert.ok(r.report.resolvedAt);
  assert.deepStrictEqual(notified[0].ids, [3]);
  await assert.rejects(call(C.update, { params: { id: '1' }, user: { id: 1, role: 'ADMIN' }, body: {} }));
});
