const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let args = null; let rows = [];
stub('utils/prismaClient.js', { event: { findMany: async (a) => { args = a; return rows; } } });
const { findClashes, norm } = require(R('utils/venueClash.js'));

const s = new Date('2026-12-05T10:00:00Z'); const e = new Date('2026-12-05T12:00:00Z');

test('asks only for overlapping published or pending events at that venue, excluding the event being edited', async () => {
  rows = [];
  await findClashes({ venue: ' Main Hall ', startsAt: s, endsAt: e, excludeId: 9 });
  assert.deepStrictEqual(args.where.status.in, ['PUBLISHED', 'PENDING_APPROVAL']);
  assert.strictEqual(args.where.startsAt.lt, e); assert.strictEqual(args.where.endsAt.gt, s);
  assert.deepStrictEqual(args.where.id, { not: 9 });
  assert.strictEqual(args.where.venue.equals, 'Main Hall'); assert.strictEqual(args.where.venue.mode, 'insensitive');
});

test('folds spacing and case, and ignores online events', async () => {
  rows = [{ id: 1, venue: 'main   HALL', mode: 'OFFLINE' }, { id: 2, venue: 'Main Hall', mode: 'ONLINE' }, { id: 3, venue: 'Main Hall B', mode: 'OFFLINE' }];
  const r = await findClashes({ venue: 'Main Hall', startsAt: s, endsAt: e });
  assert.deepStrictEqual(r.map((x) => x.id), [1]);
  assert.strictEqual(norm('  A   b '), 'a b');
});

test('nothing to check for a blank venue or a backwards time range', async () => {
  rows = [{ id: 1, venue: 'x', mode: 'OFFLINE' }]; args = null;
  assert.deepStrictEqual(await findClashes({ venue: ' ', startsAt: s, endsAt: e }), []);
  assert.deepStrictEqual(await findClashes({ venue: 'Hall', startsAt: e, endsAt: s }), []);
  assert.strictEqual(args, null);
});
