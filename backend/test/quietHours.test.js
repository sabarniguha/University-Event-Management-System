const test = require('node:test');
const assert = require('node:assert');
const { inQuietHours } = require('../src/utils/quietHours');
// Asia/Kolkata is UTC+5:30: 18:30 UTC = 00:00 campus time.
const at = (utcH, utcM) => new Date(Date.UTC(2027, 0, 5, utcH, utcM));

test('a window that crosses midnight', () => {
  const p = { quietFrom: '23:00', quietTo: '07:00' };
  assert.strictEqual(inQuietHours(p, at(18, 30)), true);   // 00:00 campus
  assert.strictEqual(inQuietHours(p, at(2, 0)), false);    // 07:30 campus
  assert.strictEqual(inQuietHours(p, at(17, 45)), true);   // 23:15 campus
  assert.strictEqual(inQuietHours(p, at(6, 30)), false);   // 12:00 campus
});
test('a same-day window and unset values', () => {
  assert.strictEqual(inQuietHours({ quietFrom: '13:00', quietTo: '14:00' }, at(8, 0)), true); // 13:30
  assert.strictEqual(inQuietHours({}, at(8, 0)), false);
  assert.strictEqual(inQuietHours({ quietFrom: '10:00', quietTo: '10:00' }, at(4, 30)), false);
  assert.strictEqual(inQuietHours(null, at(4, 30)), false);
});
