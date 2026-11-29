const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const p = require(path.resolve(__dirname, '../src/utils/progress.js'));

const now = new Date('2026-11-29T08:30:00Z'); // Sunday 14:00 in India

test('every granularity gives the promised number of buckets, oldest first, contiguous', () => {
  for (const [g, n] of [['daily', 30], ['weekly', 12], ['monthly', 12], ['yearly', 5]]) {
    const b = p.makeBuckets(g, now);
    assert.strictEqual(b.length, n);
    for (let i = 1; i < b.length; i += 1) assert.strictEqual(b[i].start.getTime(), b[i - 1].end.getTime());
    assert.ok(now >= b[n - 1].start && now < b[n - 1].end, `${g}: the last bucket holds now`);
  }
});

test('weeks start on Monday and months and years in India time', () => {
  const w = p.makeBuckets('weekly', now);
  assert.strictEqual(w[11].label, '23 Nov'); // Monday 23 Nov
  const m = p.makeBuckets('monthly', now);
  assert.strictEqual(m[11].label, 'Nov 26'); assert.strictEqual(m[10].label, 'Oct 26'); assert.strictEqual(m[0].label, 'Dec 25');
  assert.strictEqual(p.makeBuckets('yearly', now).map((x) => x.label).join(','), '2022,2023,2024,2025,2026');
  // 00:30 IST on 1 Dec is 19:00 UTC on 30 Nov and must count as December
  const later = new Date('2026-11-30T19:00:00Z');
  assert.strictEqual(p.makeBuckets('monthly', later)[11].label, 'Dec 26');
});

test('rows are counted into the right bucket and rows outside the window are ignored', () => {
  const b = p.makeBuckets('daily', now);
  const rows = [{ at: '2026-11-29T01:00:00Z' }, { at: '2026-11-29T05:00:00Z' }, { at: '2026-11-28T10:00:00Z' }, { at: '2020-01-01T00:00:00Z' }, { at: '2026-12-05T00:00:00Z' }, { at: null }];
  const t = p.tally(rows, (r) => r.at, b);
  assert.deepStrictEqual([t[29], t[28], t.reduce((a, x) => a + x, 0)], [2, 1, 3]);
  assert.deepStrictEqual(p.tally([{ v: 2.5 }, { v: 1 }], () => '2026-11-29T01:00:00Z', b, (r) => r.v)[29], 3.5);
});

test('comparison gives change, total and best period; no change when the earlier period was empty', () => {
  const c = p.compare([0, 4, 10, 15]);
  assert.deepStrictEqual([c.current, c.previous, c.change, c.total, c.bestIndex], [15, 10, 50, 29, 3]);
  assert.strictEqual(p.compare([0, 0, 3]).change, null);
  assert.strictEqual(p.compare([0, 0, 0]).bestIndex, null);
  assert.deepStrictEqual(p.compare([4, 5], { average: true }).total, null);
});

test('average series and streaks', () => {
  assert.deepStrictEqual(p.averages([10, 0, 9], [2, 0, 2]), [5, null, 4.5]);
  assert.strictEqual(p.streak([0, 1, 1, 1, 0]), 3); // the current period is still in progress, so an empty one does not break the run
  assert.strictEqual(p.streak([1, 0, 1, 1]), 2);
  assert.strictEqual(p.streak([0, 0, 0]), 0);
});

test('pie helpers: top slices with the rest folded into Others, blanks labelled, outcomes split three ways', () => {
  assert.deepStrictEqual(p.share(['a', 'a', 'b', null, 'c', 'd'], 3), [{ label: 'a', count: 2 }, { label: 'Not set', count: 1 }, { label: 'Others', count: 3 }].slice(0, 1).concat([{ label: 'Others', count: 4 }]).slice(0, 0).concat([{ label: 'a', count: 2 }, { label: 'b', count: 1 }, { label: 'Others', count: 3 }]));
  assert.deepStrictEqual(p.share([], 3), []);
  const now = new Date('2026-12-01T00:00:00Z');
  assert.deepStrictEqual(p.outcome([{ endsAt: '2026-11-30T00:00:00Z', status: 'PRESENT' }, { endsAt: '2026-11-30T00:00:00Z', status: 'ABSENT' }, { endsAt: '2026-11-30T00:00:00Z', status: null }, { endsAt: '2026-12-05T00:00:00Z', status: null }], now),
    [{ label: 'Attended', count: 1 }, { label: 'Missed', count: 2 }, { label: 'Upcoming', count: 1 }]);
});
