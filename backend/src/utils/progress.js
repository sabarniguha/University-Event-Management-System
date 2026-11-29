// Daily / weekly / monthly / yearly buckets and period-to-period comparison. Pure helpers; periods follow India time.
const IST = 5.5 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const GRANULARITIES = {
  daily: { count: 30, name: 'day', span: 'Last 30 days' },
  weekly: { count: 12, name: 'week', span: 'Last 12 weeks' },
  monthly: { count: 12, name: 'month', span: 'Last 12 months' },
  yearly: { count: 5, name: 'year', span: 'Last 5 years' },
};

const local = (ms) => new Date(ms + IST);           // a Date whose UTC fields read as India time
const fromLocal = (d) => d.getTime() - IST;          // back to a real instant

function startOf(gran, ms) {
  const d = local(ms);
  if (gran === 'yearly') return fromLocal(new Date(Date.UTC(d.getUTCFullYear(), 0, 1)));
  if (gran === 'monthly') return fromLocal(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)));
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  if (gran === 'weekly') return fromLocal(new Date(day - ((d.getUTCDay() + 6) % 7) * DAY)); // weeks start on Monday
  return fromLocal(new Date(day));
}

function next(gran, startMs) {
  const d = local(startMs);
  if (gran === 'yearly') return fromLocal(new Date(Date.UTC(d.getUTCFullYear() + 1, 0, 1)));
  if (gran === 'monthly') return fromLocal(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)));
  return startMs + (gran === 'weekly' ? 7 : 1) * DAY;
}

function label(gran, startMs) {
  const d = local(startMs);
  if (gran === 'yearly') return String(d.getUTCFullYear());
  if (gran === 'monthly') return `${MON[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`;
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
}

// Oldest first; the last bucket is the current period (still in progress).
function makeBuckets(gran, now = new Date()) {
  const cfg = GRANULARITIES[gran];
  if (!cfg) throw new Error('Unknown granularity');
  let cursor = startOf(gran, now.getTime());
  const starts = [cursor];
  for (let i = 1; i < cfg.count; i += 1) {
    const d = local(cursor - 1); // any moment inside the previous period
    cursor = startOf(gran, fromLocal(d));
    starts.unshift(cursor);
  }
  return starts.map((s) => ({ start: new Date(s), end: new Date(next(gran, s)), label: label(gran, s) }));
}

function bucketIndex(date, buckets) {
  const t = new Date(date).getTime();
  if (!(t >= buckets[0].start.getTime()) || t >= buckets[buckets.length - 1].end.getTime()) return -1;
  for (let i = buckets.length - 1; i >= 0; i -= 1) if (t >= buckets[i].start.getTime()) return i;
  return -1;
}

// Counts (or sums, via value) rows per bucket.
function tally(rows, getDate, buckets, getValue = () => 1) {
  const out = new Array(buckets.length).fill(0);
  for (const r of rows) {
    const d = getDate(r); if (!d) continue;
    const i = bucketIndex(d, buckets); if (i >= 0) out[i] += getValue(r);
  }
  return out;
}

const round = (n, p = 100) => Math.round(n * p) / p;

// Compares the current period with the one before, and finds the best period.
function compare(series, { average = false } = {}) {
  const cur = series[series.length - 1]; const prev = series[series.length - 2];
  const numbers = series.filter((v) => v !== null && v !== undefined);
  const total = average ? null : round(numbers.reduce((a, b) => a + b, 0));
  let best = null; series.forEach((v, i) => { if (v !== null && v !== undefined && v > 0 && (best === null || v > series[best])) best = i; });
  const change = cur === null || prev === null || prev === undefined || prev === 0 || cur === undefined ? null : round(((cur - prev) / prev) * 100, 10);
  return { current: cur ?? null, previous: prev ?? null, change, total, bestIndex: best };
}

// A rating series from per-bucket sums and counts (null where nobody rated).
const averages = (sums, counts) => sums.map((s, i) => (counts[i] ? round(s / counts[i], 10) : null));

// Number of most recent periods in a row (ending with the last full one or the current) that had activity.
function streak(series) {
  let n = 0;
  for (let i = series.length - 1; i >= 0; i -= 1) {
    if (series[i] > 0) n += 1; else if (i === series.length - 1) continue; else break; // the period in progress may still be empty
  }
  return n;
}

// ---- pie chart data: [{ label, count }] ----------------------------------------------------------

// Counts values, biggest first, keeping the top `max` and folding the rest into "Others".
function share(values, max = 6, blank = 'Not set') {
  const m = new Map();
  for (const v of values) { const k = (v === null || v === undefined || String(v).trim() === '') ? blank : String(v).trim(); m.set(k, (m.get(k) || 0) + 1); }
  const rows = [...m.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  if (rows.length <= max) return rows;
  const rest = rows.slice(max - 1).reduce((a, r) => a + r.count, 0);
  return [...rows.slice(0, max - 1), { label: 'Others', count: rest }];
}

// What became of registrations: attended, missed (event over, not marked present) or still to come.
// regs: { endsAt, status: 'PRESENT' | 'ABSENT' | null }
function outcome(regs, now = new Date()) {
  let attended = 0; let missed = 0; let upcoming = 0;
  for (const r of regs) {
    if (r.status === 'PRESENT') attended += 1;
    else if (new Date(r.endsAt) > now) upcoming += 1;
    else missed += 1;
  }
  return [{ label: 'Attended', count: attended }, { label: 'Missed', count: missed }, { label: 'Upcoming', count: upcoming }].filter((r) => r.count > 0);
}

module.exports = { GRANULARITIES, makeBuckets, bucketIndex, tally, compare, averages, streak, share, outcome };
