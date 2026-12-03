const crypto = require('crypto');

// Picks one id fairly. crypto.randomInt is unbiased; `rnd` can be swapped in tests.
function pickWinner(ids, rnd = (n) => crypto.randomInt(n)) {
  if (!Array.isArray(ids) || ids.length === 0) return null;
  return ids[rnd(ids.length)];
}

// A few other names to flash past on screen before the winner is revealed (never includes private details).
function shuffled(items, max = 20, rnd = (n) => crypto.randomInt(n)) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i -= 1) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, max);
}

// Who may see a draw's winner details (full name, email, department) and cancel it: admins, and the person who issued the draw.
// Older draws saved before this rule have no recorded issuer; for those, the event's own organiser counts as the issuer.
function canSeeDraw(user, draw, event) {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'ORGANIZER') return false;
  if (draw.drawnById) return draw.drawnById === user.id;
  return Boolean(event) && event.organizerId === user.id;
}

module.exports = { pickWinner, shuffled, canSeeDraw };
