const test = require('node:test');
const assert = require('node:assert');
const G = require('../src/utils/timeGroups');
const day = new Date(); day.setUTCDate(day.getUTCDate() + 3); day.setUTCHours(4, 30, 0, 0); // 10:00 campus
const wd = ((day.getUTCDay() + 6) % 7) + 1;
const ev = (id, h) => ({ id, startsAt: new Date(day.getTime() + h * 3600000), endsAt: new Date(day.getTime() + (h + 1) * 3600000) });
const cls = (id, startMin) => ({ id, weekday: wd, startMin, endMin: startMin + 60, title: 'x' });

test('only events free for every member are kept', () => {
  const m = new Map([[1, [cls(1, 600)]], [2, [cls(2, 780)]]]); // 10:00 and 13:00
  const out = G.commonFree([ev(1, 0), ev(2, 3), ev(3, 6)], m);
  assert.deepStrictEqual(out.map((e) => e.id), [3]);
});
test('codes are 6 safe characters and parsing is forgiving', () => {
  assert.match(G.newCode(), /^[A-HJ-NP-Z2-9]{6}$/);
  assert.strictEqual(G.normCode(' ab-c d23e '), 'ABCD23');
});
