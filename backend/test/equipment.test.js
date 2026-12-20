const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const E = require(R('utils/equipment.js'));

test('parseItem needs a name and a sensible count', () => {
  assert.ok(E.parseItem({ name: 'P', total: 3 }).error);
  assert.ok(E.parseItem({ name: 'Projector', total: 0 }).error);
  assert.ok(E.parseItem({ name: 'Projector', total: 2.5 }).error);
  assert.deepStrictEqual(E.parseItem({ name: ' Projector ', total: 4, description: ' HD ' }).data, { name: 'Projector', description: 'HD', total: 4 });
});

const H = 3600000; const base = Date.now() + 5 * 24 * H;
const evs = {
  1: { id: 1, title: 'Fest', status: 'PUBLISHED', startsAt: new Date(base), endsAt: new Date(base + 4 * H), organizerId: 3 },
  2: { id: 2, title: 'Quiz', status: 'PUBLISHED', startsAt: new Date(base + 2 * H), endsAt: new Date(base + 6 * H), organizerId: 4 },
  3: { id: 3, title: 'Later', status: 'PUBLISHED', startsAt: new Date(base + 48 * H), endsAt: new Date(base + 50 * H), organizerId: 3 },
};
let eq, bookings, notified;
const reset = () => { eq = [{ id: 1, name: 'Projector', description: null, total: 2, active: true }, { id: 2, name: 'Mic', description: null, total: 5, active: false }]; bookings = []; notified = []; };
reset();
const inWindow = (e, w) => e.startsAt < w.startsAt.lt && e.endsAt > w.endsAt.gt && !w.status.notIn.includes(e.status);
const db = {
  equipment: { findMany: async (a) => eq.filter((e) => !(a.where && a.where.active) || e.active), findUnique: async (a) => eq.find((e) => e.id === a.where.id) || null, create: async (a) => { const r = { id: eq.length + 1, active: true, ...a.data }; eq.push(r); return r; } },
  equipmentBooking: {
    findMany: async (a) => {
      const w = a.where;
      return bookings.filter((b) => (w.equipmentId === undefined || b.equipmentId === w.equipmentId) && (w.eventId === undefined || (w.eventId.not !== undefined ? b.eventId !== w.eventId.not : b.eventId === w.eventId)) && (w.status === undefined || b.status === w.status) && (!w.id || b.id !== w.id.not) && (!w.event || inWindow(evs[b.eventId], w.event)))
        .map((b) => ({ ...b, equipment: eq.find((e) => e.id === b.equipmentId), event: { ...evs[b.eventId], organizer: { name: 'Org' } } }));
    },
    findUnique: async (a) => { const k = a.where.eventId_equipmentId; const b = k ? bookings.find((x) => x.eventId === k.eventId && x.equipmentId === k.equipmentId) : bookings.find((x) => x.id === a.where.id); return b ? { ...b, equipment: eq.find((e) => e.id === b.equipmentId), event: evs[b.eventId] } : null; },
    create: async (a) => { const r = { id: bookings.length + 1, ...a.data }; bookings.push(r); return r; },
    update: async (a) => { const b = bookings.find((x) => x.id === a.where.id); Object.assign(b, a.data); return b; },
    updateMany: async (a) => { const b = bookings.filter((x) => x.id === a.where.id && x.status === a.where.status); b.forEach((x) => Object.assign(x, a.data)); return { count: b.length }; },
  },
  $transaction: async (fn) => fn(db),
};
stub('utils/prismaClient.js', db);
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }), notifyAdmins: async (d, p) => notified.push({ ids: 'admins', p }) });
stub('utils/audit.js', { audit: async () => {} });
stub('utils/access.js', { loadManagedEvent: async (id, u) => { const e = evs[id]; if (!e) { const x = new Error('nf'); x.status = 404; throw x; } if (u.role !== 'ADMIN' && e.organizerId !== u.id) { const x = new Error('no'); x.status = 403; throw x; } return e; } });
const C = require(R('controllers/equipmentController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const code = (e) => e.status || e.statusCode;
const org3 = { id: 3, role: 'ORGANIZER', name: 'Org3' }; const org4 = { id: 4, role: 'ORGANIZER', name: 'Org4' }; const admin = { id: 1, role: 'ADMIN', name: 'Admin' };

test('an organiser requests, the admin is told, and a duplicate request is refused', async () => {
  reset();
  await call(C.request, { user: org3, params: { eventId: '1' }, body: { equipmentId: 1, qty: 2 } });
  assert.strictEqual(notified[0].ids, 'admins');
  await assert.rejects(call(C.request, { user: org3, params: { eventId: '1' }, body: { equipmentId: 1, qty: 1 } }), (e) => code(e) === 409);
  await assert.rejects(call(C.request, { user: org3, params: { eventId: '1' }, body: { equipmentId: 1, qty: 3 } }), (e) => code(e) === 400); // more than owned
  await assert.rejects(call(C.request, { user: org3, params: { eventId: '1' }, body: { equipmentId: 2, qty: 1 } }), (e) => code(e) === 400); // inactive
  await assert.rejects(call(C.request, { user: org4, params: { eventId: '1' }, body: { equipmentId: 1, qty: 1 } }), (e) => code(e) === 403); // not their event
});

test('approving can not overbook an overlapping event, but a later event is fine', async () => {
  reset();
  await call(C.request, { user: org3, params: { eventId: '1' }, body: { equipmentId: 1, qty: 2 } });
  await call(C.request, { user: org4, params: { eventId: '2' }, body: { equipmentId: 1, qty: 1 } });
  await call(C.request, { user: org3, params: { eventId: '3' }, body: { equipmentId: 1, qty: 2 } });
  await call(C.decide, { user: admin, params: { id: '1' }, body: { action: 'approve' } });
  await assert.rejects(call(C.decide, { user: admin, params: { id: '2' }, body: { action: 'approve' } }), (e) => code(e) === 409 && /0 Projector/.test(e.message));
  await call(C.decide, { user: admin, params: { id: '3' }, body: { action: 'approve' } });
  const list = await call(C.requests, { user: admin, query: { status: 'PENDING' } });
  assert.strictEqual(list.requests[0].free, 0);
  await assert.rejects(call(C.decide, { user: admin, params: { id: '1' }, body: { action: 'decline' } }), (e) => code(e) === 409); // already answered
});

test('the organiser sees free counts for their slot and is told the decision; cancelling frees the items', async () => {
  reset();
  await call(C.request, { user: org3, params: { eventId: '1' }, body: { equipmentId: 1, qty: 2 } });
  await call(C.decide, { user: admin, params: { id: '1' }, body: { action: 'approve', adminNote: 'Collect from office' } });
  assert.ok(notified.some((n) => Array.isArray(n.ids) && /approved/.test(n.p.title)));
  const forQuiz = await call(C.forEvent, { user: org4, params: { eventId: '2' } });
  assert.strictEqual(forQuiz.items.find((i) => i.id === 1).free, 0);
  await call(C.cancel, { user: org3, params: { id: '1' } });
  assert.strictEqual((await call(C.forEvent, { user: org4, params: { eventId: '2' } })).items.find((i) => i.id === 1).free, 2);
});

test('a declined request can be asked for again', async () => {
  reset();
  await call(C.request, { user: org3, params: { eventId: '1' }, body: { equipmentId: 1, qty: 1 } });
  await call(C.decide, { user: admin, params: { id: '1' }, body: { action: 'decline', adminNote: 'In repair' } });
  const r = await call(C.request, { user: org3, params: { eventId: '1' }, body: { equipmentId: 1, qty: 1 } });
  assert.strictEqual(r.booking.status, 'PENDING');
  assert.strictEqual(bookings.length, 1);
});
