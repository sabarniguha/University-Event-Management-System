const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const s = require(path.resolve(__dirname, '../src/utils/series.js'));

const ev = { startsAt: new Date('2026-12-07T04:30:00Z'), endsAt: new Date('2026-12-07T06:30:00Z'), registrationDeadline: new Date('2026-12-06T04:30:00Z'), earlyBirdUntil: null };

test('weekly and fortnightly dates keep the clock time and move the deadline too', () => {
  const w = s.occurrences(ev, 'WEEKLY', 3);
  assert.deepStrictEqual(w.map((o) => o.startsAt.toISOString()), ['2026-12-07T04:30:00.000Z', '2026-12-14T04:30:00.000Z', '2026-12-21T04:30:00.000Z']);
  assert.strictEqual(w[1].endsAt.toISOString(), '2026-12-14T06:30:00.000Z');
  assert.strictEqual(w[2].registrationDeadline.toISOString(), '2026-12-20T04:30:00.000Z');
  assert.strictEqual(w[1].earlyBirdUntil, null);
  assert.strictEqual(s.occurrences(ev, 'BIWEEKLY', 2)[1].startsAt.toISOString(), '2026-12-21T04:30:00.000Z');
});

test('monthly keeps the day of the month and clamps short months', () => {
  const m = s.occurrences({ ...ev, startsAt: new Date('2026-01-31T04:30:00Z'), endsAt: new Date('2026-01-31T06:30:00Z'), registrationDeadline: null }, 'MONTHLY', 3);
  assert.deepStrictEqual(m.map((o) => o.startsAt.toISOString().slice(0, 10)), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.strictEqual(m[1].endsAt.toISOString(), '2026-02-28T06:30:00.000Z');
});

test('a late-night IST event does not slip a day when repeated monthly', () => {
  // 23:30 IST on 15 Jan is 18:00 UTC on 15 Jan
  const m = s.occurrences({ ...ev, startsAt: new Date('2026-01-15T18:00:00Z'), endsAt: new Date('2026-01-15T19:00:00Z'), registrationDeadline: null }, 'MONTHLY', 2);
  assert.strictEqual(m[1].startsAt.toISOString(), '2026-02-15T18:00:00.000Z');
});

test('a copy starts as a draft, is not featured, belongs to the same organiser and carries over the other settings', () => {
  const base = { id: 1, title: 'Club', status: 'PUBLISHED', featured: true, seriesId: null, submittedAt: new Date(), reviewedById: 4, rejectionReason: 'x', organizerId: 9, createdAt: new Date(), updatedAt: new Date(), capacity: 40, fee: 100, waitlistClaimHours: 12, ...ev };
  const c = s.copyData(base, 'WEEKLY', 1);
  assert.strictEqual(c.status, 'DRAFT'); assert.strictEqual(c.featured, false); assert.strictEqual(c.organizerId, 9);
  assert.strictEqual(c.id, undefined); assert.strictEqual(c.seriesId, undefined); assert.strictEqual(c.reviewedById, undefined);
  assert.strictEqual(c.capacity, 40); assert.strictEqual(c.waitlistClaimHours, 12); assert.strictEqual(c.title, 'Club');
  assert.strictEqual(c.startsAt.toISOString(), '2026-12-14T04:30:00.000Z');
});
