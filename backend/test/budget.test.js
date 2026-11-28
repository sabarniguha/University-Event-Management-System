const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const b = require(path.resolve(__dirname, '../src/utils/budget.js'));

const items = [
  { kind: 'INCOME', category: 'Sponsorship', amount: 10000 },
  { kind: 'INCOME', category: 'Grant', amount: 2000 },
  { kind: 'EXPENSE', category: 'Venue', amount: 4000 },
  { kind: 'EXPENSE', category: 'Prizes', amount: 5000 },
  { kind: 'EXPENSE', category: 'Prizes', amount: 1000 },
];

test('adds fee, sponsor and other income against expenses', () => {
  const t = b.summarise(items, 3000);
  assert.deepStrictEqual([t.feeIncome, t.sponsorIncome, t.otherIncome], [3000, 10000, 2000]);
  assert.strictEqual(t.totalIncome, 15000);
  assert.strictEqual(t.totalExpenses, 10000);
  assert.strictEqual(t.net, 5000);
});

test('groups by category, biggest first, and shows a loss as negative', () => {
  const t = b.summarise([{ kind: 'EXPENSE', category: 'Prizes', amount: 5000 }, { kind: 'EXPENSE', category: 'Prizes', amount: 1000 }, { kind: 'EXPENSE', category: 'Venue', amount: 4000 }], 0);
  assert.deepStrictEqual(t.byCategory[0], { kind: 'EXPENSE', category: 'Prizes', amount: 6000 });
  assert.strictEqual(t.net, -10000);
});

test('empty budget is all zero and paise convert to rupees', () => {
  assert.deepStrictEqual([b.summarise([], 0).totalIncome, b.summarise([], 0).net], [0, 0]);
  assert.strictEqual(b.rupeesFromPaise(49900), 499);
  assert.strictEqual(b.rupeesFromPaise(null), 0);
});
