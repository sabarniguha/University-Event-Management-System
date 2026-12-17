// Attendance buddy helpers (pure, no database).
const clean = (v) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const firstName = (name) => clean(name).split(' ')[0] || 'Student';
const same = (a, b) => Boolean(a) && Boolean(b) && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

// Closer is better: same department counts most, then the same year. Earlier sign-ups win ties.
const score = (me, other) => (same(me.department, other.department) ? 2 : 0) + (me.year && other.year && me.year === other.year ? 1 : 0);

// candidates: [{ userId, createdAt, user: { department, year } }] of students still looking (never including me).
function pickPartner(me, candidates) {
  const list = (candidates || []).filter((c) => c.userId !== me.id);
  if (list.length === 0) return null;
  return list.slice().sort((a, b) => score(me, b.user || {}) - score(me, a.user || {}) || new Date(a.createdAt) - new Date(b.createdAt))[0];
}

const partnerCard = (u) => (u ? { name: u.name, firstName: firstName(u.name), department: u.department || null, year: u.year || null, phone: u.phone || null, email: u.email } : null);

module.exports = { clean, firstName, score, pickPartner, partnerCard };
