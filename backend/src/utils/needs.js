// Catering and needs summary rules (pure, no database).
const FOOD = { VEG: 'Vegetarian', NON_VEG: 'Non-vegetarian', EGG: 'Eggetarian', VEGAN: 'Vegan', JAIN: 'Jain', NONE: 'No food needed' };
const SHIRTS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const clean = (v, max) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// Keeps only the answers the event actually asks for, validated. Returns { data } or { error }.
function cleanAnswers(cfg, body) {
  const b = body || {};
  const data = {};
  if (cfg.askFood) {
    const food = b.food ? String(b.food) : '';
    if (food && !FOOD[food]) return { error: 'Pick one of the food options.' };
    data.food = food || null;
    data.allergies = clean(b.allergies, 100) || null;
  }
  if (cfg.askShirt) {
    const size = b.shirtSize ? String(b.shirtSize).toUpperCase() : '';
    if (size && !SHIRTS.includes(size)) return { error: 'Pick one of the T-shirt sizes.' };
    data.shirtSize = size || null;
  }
  if (cfg.askAccess) data.accessNeeds = clean(b.accessNeeds, 200) || null;
  return { data };
}

// rows: [{ name, email, food, allergies, shirtSize, accessNeeds }] for students who hold a seat; answered rows may have nulls.
function summarize(cfg, rows) {
  const tally = (key, order) => {
    const t = Object.fromEntries(order.map((k) => [k, 0]));
    let none = 0;
    for (const r of rows) { if (r[key] && t[r[key]] !== undefined) t[r[key]] += 1; else none += 1; }
    return { counts: order.map((k) => ({ value: k, label: FOOD[k] || k, count: t[k] })), unanswered: none };
  };
  const out = { seats: rows.length };
  if (cfg.askFood) {
    out.food = tally('food', Object.keys(FOOD));
    out.allergies = rows.filter((r) => r.allergies).map((r) => ({ name: r.name, note: r.allergies }));
  }
  if (cfg.askShirt) out.shirt = tally('shirtSize', SHIRTS);
  if (cfg.askAccess) out.access = rows.filter((r) => r.accessNeeds).map((r) => ({ name: r.name, note: r.accessNeeds }));
  return out;
}

const csvCell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
function toCsv(cfg, rows) {
  const head = ['Name', 'Email', ...(cfg.askFood ? ['Food', 'Allergies'] : []), ...(cfg.askShirt ? ['T-shirt'] : []), ...(cfg.askAccess ? ['Accessibility'] : [])];
  const lines = [head, ...rows.map((r) => [r.name, r.email, ...(cfg.askFood ? [FOOD[r.food] || '', r.allergies || ''] : []), ...(cfg.askShirt ? [r.shirtSize || ''] : []), ...(cfg.askAccess ? [r.accessNeeds || ''] : [])])];
  return lines.map((l) => l.map(csvCell).join(',')).join('\n');
}

module.exports = { FOOD, SHIRTS, clean, cleanAnswers, summarize, toCsv };
