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

module.exports = { pickWinner, shuffled };
