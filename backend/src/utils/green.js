// Sustainability rules (pure helpers).
const PRACTICES = [
  { key: 'digital-tickets', label: 'Digital tickets and no printed passes' },
  { key: 'reusable-cups', label: 'Reusable cups, plates or bottles' },
  { key: 'recycling-bins', label: 'Separate recycling bins at the venue' },
  { key: 'food-donation', label: 'Leftover food given away' },
  { key: 'local-vendors', label: 'Local or low-packaging vendors' },
  { key: 'public-transport', label: 'Encouraged walking, cycling or shared rides' },
];
const KEYS = PRACTICES.map((p) => p.key);
const PAPER_PER_TICKET = 2; // sheets a printed ticket and sign-in list would use, an estimate

const kg = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.round(Math.min(n, 100000) * 10) / 10 : null; };

function parseLog(body) {
  const b = body || {};
  const wasteKg = kg(b.wasteKg ?? 0); const recycledKg = kg(b.recycledKg ?? 0); const foodDonatedKg = kg(b.foodDonatedKg ?? 0);
  const cups = Number(b.reusableCups ?? 0);
  if ([wasteKg, recycledKg, foodDonatedKg].includes(null)) return { error: 'Weights must be zero or more.' };
  if (!Number.isInteger(cups) || cups < 0 || cups > 100000) return { error: 'Reusable cups must be a whole number, zero or more.' };
  const practices = [...new Set((Array.isArray(b.practices) ? b.practices : []).filter((k) => KEYS.includes(k)))];
  return { data: { wasteKg, recycledKg, foodDonatedKg, reusableCups: cups, practices } };
}

// 0-100: up to 60 for habits (10 each), up to 40 for how much of the waste was recycled.
function scoreOf(g) {
  const habits = (g.practices || []).filter((k) => KEYS.includes(k)).length * 10;
  const total = (g.wasteKg || 0) + (g.recycledKg || 0);
  const recycling = total > 0 ? Math.round(((g.recycledKg || 0) / total) * 40) : 0;
  return Math.min(100, habits + recycling);
}
const gradeOf = (s) => (s >= 80 ? 'Excellent' : s >= 55 ? 'Good' : s >= 25 ? 'Getting there' : 'Just started');

module.exports = { PRACTICES, PAPER_PER_TICKET, parseLog, scoreOf, gradeOf };
