// Event budget maths. Money here is whole rupees; online fee income comes from paid payments (stored in paise).
const INCOME_CATEGORIES = ['Sponsorship', 'Grant', 'Donation', 'Merchandise', 'Other income'];
const EXPENSE_CATEGORIES = ['Venue', 'Food and refreshments', 'Prizes', 'Printing and marketing', 'Equipment', 'Travel', 'Honorarium', 'Decor', 'Other expense'];

function summarise(items, feeIncomeRupees = 0) {
  let sponsor = 0; let other = 0; let expenses = 0;
  const byCategory = new Map();
  for (const it of items) {
    if (it.kind === 'INCOME') { if (it.category === 'Sponsorship') sponsor += it.amount; else other += it.amount; }
    else expenses += it.amount;
    const key = `${it.kind}:${it.category}`;
    byCategory.set(key, (byCategory.get(key) || 0) + it.amount);
  }
  const income = feeIncomeRupees + sponsor + other;
  return {
    feeIncome: feeIncomeRupees, sponsorIncome: sponsor, otherIncome: other,
    totalIncome: income, totalExpenses: expenses, net: income - expenses,
    byCategory: [...byCategory.entries()].map(([k, amount]) => { const [kind, category] = k.split(':'); return { kind, category, amount }; }).sort((a, b) => b.amount - a.amount),
  };
}

const rupeesFromPaise = (paise) => Math.round((paise || 0) / 100);

module.exports = { summarise, rupeesFromPaise, INCOME_CATEGORIES, EXPENSE_CATEGORIES };
