const test = require('node:test');
const assert = require('node:assert');
const G = require('../src/utils/green');

test('score combines habits and recycling share', () => {
  assert.strictEqual(G.scoreOf({ practices: [], wasteKg: 0, recycledKg: 0 }), 0);
  assert.strictEqual(G.scoreOf({ practices: ['digital-tickets', 'recycling-bins'], wasteKg: 10, recycledKg: 10 }), 20 + 20);
  assert.strictEqual(G.scoreOf({ practices: G.PRACTICES.map((p) => p.key), wasteKg: 0, recycledKg: 5 }), 100);
});
test('log input is validated and unknown habits are dropped', () => {
  assert.ok(G.parseLog({ wasteKg: -1 }).error);
  assert.ok(G.parseLog({ reusableCups: 1.5 }).error);
  const ok = G.parseLog({ wasteKg: '4.26', practices: ['digital-tickets', 'bogus', 'digital-tickets'] });
  assert.strictEqual(ok.data.wasteKg, 4.3);
  assert.deepStrictEqual(ok.data.practices, ['digital-tickets']);
});
test('grades', () => { assert.strictEqual(G.gradeOf(90), 'Excellent'); assert.strictEqual(G.gradeOf(0), 'Just started'); });
