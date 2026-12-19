// Judging and scoring maths and rules (pure, no database).
const MAX_CRITERIA = 8;
const clean = (v) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const round2 = (n) => Math.round(n * 100) / 100;

// Turns what the organiser typed into criteria rows, or an error message.
function parseCriteria(input) {
  if (!Array.isArray(input) || input.length === 0) return { error: 'Add at least one scoring criterion.' };
  if (input.length > MAX_CRITERIA) return { error: `Use at most ${MAX_CRITERIA} criteria.` };
  const seen = new Set();
  const rows = [];
  for (const [i, c] of input.entries()) {
    const name = clean(c && c.name).slice(0, 60);
    const maxScore = Number(c && c.maxScore);
    const weight = Number(c && c.weight);
    if (name.length < 2) return { error: `Criterion ${i + 1} needs a name.` };
    if (seen.has(name.toLowerCase())) return { error: `"${name}" is listed twice.` };
    if (!Number.isInteger(maxScore) || maxScore < 1 || maxScore > 100) return { error: `"${name}": the top score must be a whole number from 1 to 100.` };
    if (!Number.isInteger(weight) || weight < 1 || weight > 10) return { error: `"${name}": the weight must be a whole number from 1 to 10.` };
    seen.add(name.toLowerCase());
    rows.push({ name, maxScore, weight, position: i });
  }
  return { rows };
}

// One judge's marks for one entry as a percentage (null until every criterion is scored).
function judgePercent(criteria, marks) {
  const total = criteria.reduce((s, c) => s + c.weight, 0);
  if (total === 0) return null;
  let sum = 0;
  for (const c of criteria) {
    const v = marks[c.id];
    if (v === undefined || v === null) return null;
    sum += (Math.min(Math.max(v, 0), c.maxScore) / c.maxScore) * c.weight;
  }
  return (sum / total) * 100;
}

// With 5 or more judges the highest and the lowest mark are dropped, so one harsh or generous judge can not decide it.
function combine(percents) {
  const p = percents.slice().sort((a, b) => a - b);
  const use = p.length >= 5 ? p.slice(1, -1) : p;
  return use.reduce((s, x) => s + x, 0) / use.length;
}

// entries: [{ key, label, members }], scores: [{ judgeId, entryKey, criterionId, score }], judgeIds: current judges only.
// Returns every entry with { percent, judges, rank } (rank null when nobody has fully scored it). Equal scores share a rank (1, 1, 3).
function leaderboard({ criteria, entries, scores, judgeIds }) {
  const judges = new Set(judgeIds);
  const byEntry = new Map();
  for (const s of scores) {
    if (!judges.has(s.judgeId)) continue;
    const k = `${s.entryKey}|${s.judgeId}`;
    if (!byEntry.has(k)) byEntry.set(k, {});
    byEntry.get(k)[s.criterionId] = s.score;
  }
  const rows = entries.map((e) => {
    const percents = [];
    for (const j of judges) {
      const m = byEntry.get(`${e.key}|${j}`);
      const p = m ? judgePercent(criteria, m) : null;
      if (p !== null) percents.push(p);
    }
    return { ...e, judges: percents.length, percent: percents.length ? round2(combine(percents)) : null, rank: null };
  });
  const ranked = rows.filter((r) => r.percent !== null).sort((a, b) => b.percent - a.percent || a.label.localeCompare(b.label));
  ranked.forEach((r, i) => { r.rank = i > 0 && r.percent === ranked[i - 1].percent ? ranked[i - 1].rank : i + 1; });
  return [...ranked, ...rows.filter((r) => r.percent === null).sort((a, b) => a.label.localeCompare(b.label))];
}

// How far each judge has got: entries fully scored out of the entries they may score.
function progress({ criteria, entries, scores, judges }) {
  return judges.map((j) => {
    let done = 0;
    let open = 0;
    for (const e of entries) {
      if ((e.userIds || []).includes(j.userId)) continue; // their own entry
      open += 1;
      const m = {};
      for (const s of scores) if (s.judgeId === j.userId && s.entryKey === e.key) m[s.criterionId] = s.score;
      if (judgePercent(criteria, m) !== null) done += 1;
    }
    return { userId: j.userId, name: j.name, done, total: open };
  });
}

module.exports = { MAX_CRITERIA, clean, parseCriteria, judgePercent, combine, leaderboard, progress, round2 };
