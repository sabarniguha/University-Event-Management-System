// Turns raw vote rows into counts per option. Pure, so it is easy to test.
function tallyVotes(options, votes) {
  const counts = options.map(() => 0);
  for (const v of votes) if (Number.isInteger(v.choice) && v.choice >= 0 && v.choice < counts.length) counts[v.choice] += 1;
  const total = counts.reduce((a, b) => a + b, 0);
  return options.map((label, i) => ({ label, votes: counts[i], percent: total ? Math.round((counts[i] / total) * 100) : 0 }));
}

module.exports = { tallyVotes };
