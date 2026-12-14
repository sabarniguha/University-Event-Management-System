const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const future = new Date(Date.now() + 5 * 86400000);
const event = { id: 9, title: 'Hack', status: 'PUBLISHED', startsAt: future, teamMax: 1, requiresRegistrationApproval: false, department: null, venue: 'Hall', fee: 100 };
let reg, users, transfers, payments, regs, notified, refundOpen;
const reset = () => {
  reg = { id: 1, eventId: 9, userId: 1, status: 'REGISTERED', ticketCode: 'old', event };
  users = { 'b@u.edu': { id: 2, name: 'Bea', email: 'b@u.edu', role: 'STUDENT', isActive: true, department: 'CSE' }, 'p@u.edu': { id: 3, name: 'Prof', email: 'p@u.edu', role: 'ORGANIZER', isActive: true } };
  transfers = []; payments = [{ id: 1, registrationId: 1, status: 'PAID', userId: 1 }]; regs = [reg]; notified = []; refundOpen = null;
};
reset();
const match = (row, where) => Object.entries(where).every(([k, v]) => (v && typeof v === 'object' && 'not' in v ? row[k] !== v.not : row[k] === v));
const db = {
  registration: {
    findUnique: async (a) => { if (a.where.id) return regs.find((r) => r.id === a.where.id) ? { ...regs.find((r) => r.id === a.where.id), event } : null; const k = a.where.eventId_userId; return regs.find((r) => r.eventId === k.eventId && r.userId === k.userId) || null; },
    update: async (a) => { Object.assign(regs.find((r) => r.id === a.where.id), a.data); return {}; },
    delete: async (a) => { regs = regs.filter((r) => r.id !== a.where.id); return {}; },
  },
  user: { findUnique: async (a) => users[a.where.email] || null },
  attendance: { deleteMany: async () => ({}) },
  payment: { updateMany: async (a) => { payments.filter((p) => match(p, a.where)).forEach((p) => Object.assign(p, a.data)); return {}; } },
  seatTransfer: {
    findFirst: async (a) => transfers.find((t) => match(t, a.where)) || null,
    findUnique: async (a) => { const t = transfers.find((x) => x.id === a.where.id); return t ? { ...t, event, from: { name: 'Ann' }, to: { ...users['b@u.edu'] } } : null; },
    create: async (a) => { const t = { id: transfers.length + 1, status: 'PENDING', createdAt: new Date(), respondedAt: null, ...a.data, event, from: { name: 'Ann', email: 'a@u.edu' }, to: { name: 'Bea', email: 'b@u.edu' } }; transfers.push(t); return t; },
    updateMany: async (a) => { const rows = transfers.filter((t) => match(t, a.where)); rows.forEach((t) => Object.assign(t, a.data)); return { count: rows.length }; },
    findMany: async () => transfers,
  },
  $transaction: async (fn) => fn(db),
};
stub('utils/prismaClient.js', db);
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }), notifyAdmins: async () => {} });
stub('utils/audit.js', { audit: async () => {} });
stub('utils/refundHold.js', { openRefund: async () => refundOpen });
const C = require(R('controllers/seatTransferController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const status = (e) => e.status || e.statusCode;
const me = { id: 1, name: 'Ann' };

test('offering a seat creates a pending transfer and tells the friend', async () => {
  reset();
  const r = await call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu', note: 'cannot come' } });
  assert.strictEqual(r.transfer.status, 'PENDING');
  assert.strictEqual(transfers.length, 1);
  assert.deepStrictEqual(notified[0].ids, [2]);
});

test('offer is refused for someone else\'s seat, a missing or non-student account, yourself, and a second offer', async () => {
  reset();
  await assert.rejects(call(C.offer, { user: { id: 7, name: 'X' }, body: { registrationId: 1, email: 'b@u.edu' } }), (e) => status(e) === 404);
  await assert.rejects(call(C.offer, { user: me, body: { registrationId: 1, email: 'nobody@u.edu' } }), (e) => status(e) === 404);
  await assert.rejects(call(C.offer, { user: me, body: { registrationId: 1, email: 'p@u.edu' } }), (e) => status(e) === 409);
  users['a@u.edu'] = { id: 1, name: 'Ann', email: 'a@u.edu', role: 'STUDENT', isActive: true };
  await assert.rejects(call(C.offer, { user: me, body: { registrationId: 1, email: 'a@u.edu' } }), (e) => status(e) === 409);
  await call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu' } });
  await assert.rejects(call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu' } }), (e) => status(e) === 409);
});

test('team events, approval events, started events and open refunds block an offer', async () => {
  reset(); event.teamMax = 3;
  await assert.rejects(call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu' } }), (e) => status(e) === 409);
  event.teamMax = 1; event.requiresRegistrationApproval = true;
  await assert.rejects(call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu' } }), (e) => status(e) === 409);
  event.requiresRegistrationApproval = false; event.startsAt = new Date(Date.now() - 1000);
  await assert.rejects(call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu' } }), (e) => status(e) === 409);
  event.startsAt = future; refundOpen = { id: 1 };
  await assert.rejects(call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu' } }), (e) => status(e) === 409);
  refundOpen = null;
});

test('department limited events only go to that department', async () => {
  reset(); event.department = 'ECE';
  await assert.rejects(call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu' } }), (e) => status(e) === 409);
  event.department = null;
});

test('accepting moves the seat, gives a new ticket, moves the paid payment and tells both students', async () => {
  reset();
  await call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu' } });
  notified.length = 0;
  const r = await call(C.respond, { user: { id: 2, name: 'Bea' }, params: { id: '1' }, body: { action: 'accept' } });
  assert.strictEqual(r.status, 'ACCEPTED');
  assert.strictEqual(regs[0].userId, 2);
  assert.notStrictEqual(regs[0].ticketCode, 'old');
  assert.strictEqual(payments[0].userId, 2);
  assert.strictEqual(transfers[0].status, 'ACCEPTED');
  assert.deepStrictEqual(notified.flatMap((n) => n.ids).sort(), [1, 2]);
});

test('accepting replaces my own cancelled registration for the same event', async () => {
  reset();
  regs.push({ id: 5, eventId: 9, userId: 2, status: 'CANCELLED' });
  await call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu' } }).catch(() => {});
  // a cancelled row does not block the offer
  assert.strictEqual(transfers.length, 1);
  await call(C.respond, { user: { id: 2, name: 'Bea' }, params: { id: '1' }, body: { action: 'accept' } });
  assert.strictEqual(regs.filter((r) => r.eventId === 9 && r.userId === 2).length, 1);
  assert.strictEqual(regs.find((r) => r.id === 1).userId, 2);
});

test('only the receiver can answer, and an answered offer can not be answered again', async () => {
  reset();
  await call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu' } });
  await assert.rejects(call(C.respond, { user: { id: 9, name: 'Z' }, params: { id: '1' }, body: { action: 'accept' } }), (e) => status(e) === 404);
  await call(C.respond, { user: { id: 2, name: 'Bea' }, params: { id: '1' }, body: { action: 'decline' } });
  assert.strictEqual(regs[0].userId, 1);
  await assert.rejects(call(C.respond, { user: { id: 2, name: 'Bea' }, params: { id: '1' }, body: { action: 'accept' } }), (e) => status(e) === 409);
});

test('the seat holder can withdraw a pending offer', async () => {
  reset();
  await call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu' } });
  await assert.rejects(call(C.withdraw, { user: { id: 2 }, params: { id: '1' } }), (e) => status(e) === 404);
  await call(C.withdraw, { user: me, params: { id: '1' } });
  assert.strictEqual(transfers[0].status, 'CANCELLED');
});

test('mine splits incoming offers from outgoing ones', async () => {
  reset();
  await call(C.offer, { user: me, body: { registrationId: 1, email: 'b@u.edu' } });
  const a = await call(C.mine, { user: me });
  assert.strictEqual(a.outgoing.length, 1); assert.strictEqual(a.incoming.length, 0);
  const b = await call(C.mine, { user: { id: 2 } });
  assert.strictEqual(b.incoming.length, 1);
});
