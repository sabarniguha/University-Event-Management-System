const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let won = []; const created = []; let present = [{ user: { id: 1, name: 'Asha Rao' } }, { user: { id: 2, name: 'Raj Roy' } }, { user: { id: 3, name: 'Meera Das' } }];
stub('utils/prismaClient.js', {
  event: { findUnique: async () => ({ id: 1, status: 'PUBLISHED', organizerId: 9 }) },
  registration: { findMany: async (a) => { assert.deepStrictEqual(a.where.attendance, { is: { status: 'PRESENT' } }); return present; } },
  eventDraw: { findMany: async () => won, count: async () => won.length, create: async (a) => { const r = { id: 7, ...a.data }; created.push(r); return r; } },
});
stub('utils/access.js', { canManageEvent: (u, e) => u.role === 'ADMIN' || u.id === e.organizerId, loadManagedEvent: async () => ({ id: 1, title: 'Fest', status: 'PUBLISHED' }) });
stub('utils/notify.js', { notify: async () => {} });
stub('utils/audit.js', { audit: async () => {} });
const D = require(R('utils/draw.js'));
const C = require(R('controllers/drawController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const status = (e) => e.status || e.statusCode;

test('winner is picked by the supplied random index and shuffling keeps every name', () => {
  assert.strictEqual(D.pickWinner([10, 20, 30], () => 2), 30);
  assert.strictEqual(D.pickWinner([]), null);
  assert.deepStrictEqual(D.shuffled(['a', 'b', 'c'], 20, (n) => n - 1).sort(), ['a', 'b', 'c']);
});

test('drawing picks from present students who have not won, hides full names publicly and removes the winner from the pool', async () => {
  won = [{ winnerId: 1 }];
  const r = await call(C.draw, { params: { eventId: '1' }, user: { id: 9, role: 'ORGANIZER', name: 'Org' }, body: { prize: 'Headphones' } });
  assert.ok([2, 3].includes(created[0].winnerId));
  assert.strictEqual(r.remaining, 1);
  assert.ok(r.reel.every((n) => /^\w+ \w\.$/.test(n)));
  const l = await call(C.list, { params: { eventId: '1' }, user: { id: 9, role: 'ORGANIZER' } });
  assert.strictEqual(l.eligible, 2);
});

test('no eligible students and a missing prize name are refused', async () => {
  present = [];
  await assert.rejects(call(C.draw, { params: { eventId: '1' }, user: { id: 9, role: 'ORGANIZER' }, body: { prize: 'Cap' } }), (e) => status(e) === 400);
  present = [{ user: { id: 2, name: 'Raj Roy' } }];
  await assert.rejects(call(C.draw, { params: { eventId: '1' }, user: { id: 9, role: 'ORGANIZER' }, body: { prize: '' } }), (e) => e.name === 'ZodError');
});

test('my prizes lists only what I won, newest first, with the event name', async () => {
  const prisma = require(R('utils/prismaClient.js'));
  let where = null;
  prisma.eventDraw.findMany = async (a) => { where = a.where; return [{ id: 4, prize: 'Cap', createdAt: new Date(0), event: { id: 1, title: 'Fest', startsAt: new Date(0) } }]; };
  const r = await call(C.mine, { user: { id: 5, role: 'STUDENT' } });
  assert.deepStrictEqual(where, { winnerId: 5 });
  assert.deepStrictEqual(r.prizes.map((p) => [p.prize, p.eventTitle]), [['Cap', 'Fest']]);
});
