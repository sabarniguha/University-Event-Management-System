const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

stub('utils/prismaClient.js', {});
const co = require(R('utils/coOrganizers.js'));
const { canManageEvent } = require(R('utils/access.js'));

const event = { id: 5, organizerId: 1 };

test('owner and admin can manage as before; a stranger cannot', () => {
  co.replaceAll([]);
  assert.ok(canManageEvent({ id: 1, role: 'ORGANIZER' }, event));
  assert.ok(canManageEvent({ id: 99, role: 'ADMIN' }, event));
  assert.ok(!canManageEvent({ id: 2, role: 'ORGANIZER' }, event));
});

test('a co-organiser can manage only the event they were added to', () => {
  co.replaceAll([{ eventId: 5, userId: 2 }]);
  assert.ok(canManageEvent({ id: 2, role: 'ORGANIZER' }, event));
  assert.ok(!canManageEvent({ id: 2, role: 'ORGANIZER' }, { id: 6, organizerId: 1 }));
  assert.ok(!canManageEvent({ id: 3, role: 'ORGANIZER' }, event));
});

test('removing a co-organiser takes the access away at once; a student is never promoted by the list', () => {
  co.replaceAll([{ eventId: 5, userId: 2 }]);
  assert.ok(!canManageEvent({ id: 2, role: 'STUDENT' }, event));
  co.remove(5, 2);
  assert.ok(!canManageEvent({ id: 2, role: 'ORGANIZER' }, event));
  co.add(5, 2);
  assert.ok(canManageEvent({ id: 2, role: 'ORGANIZER' }, event));
});

test('the list is reloaded from the database', async () => {
  co.replaceAll([]);
  await co.load({ eventCoOrganizer: { findMany: async () => [{ eventId: 5, userId: 7 }] } });
  assert.ok(co.has(5, 7) && co.size() === 1);
});
