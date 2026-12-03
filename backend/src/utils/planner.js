// "Best time to host": works out which weekdays and times of day have drawn the most students on this campus,
// and suggests upcoming dates that are both promising and not crowded. All times are India time (UTC+5:30).
const IST = 5.5 * 3600 * 1000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SLOTS = [['Morning (before 12 pm)', 0, 12], ['Afternoon (12 to 4 pm)', 12, 16], ['Evening (4 to 8 pm)', 16, 20], ['Night (after 8 pm)', 20, 24]];

const local = (d) => new Date(new Date(d).getTime() + IST);
const weekdayOf = (d) => local(d).getUTCDay();
const hourOf = (d) => local(d).getUTCHours();
const slotOf = (h) => SLOTS.findIndex(([, a, b]) => h >= a && h < b);
const dayKey = (d) => local(d).toISOString().slice(0, 10);

// events: [{ startsAt, registered, present }]  ->  one row per bucket with averages
function summarise(events, bucketOf, labels) {
  const rows = labels.map((label) => ({ label, events: 0, registered: 0, present: 0 }));
  for (const e of events) {
    const b = rows[bucketOf(e.startsAt)];
    if (!b) continue;
    b.events += 1; b.registered += e.registered; b.present += e.present;
  }
  return rows.map((r) => ({
    label: r.label, events: r.events,
    avgRegistrations: r.events ? Math.round((r.registered / r.events) * 10) / 10 : 0,
    showUpRate: r.registered ? Math.round((r.present / r.registered) * 100) : null,
  }));
}

const byWeekday = (events) => summarise(events, weekdayOf, WEEKDAYS);
const bySlot = (events) => summarise(events, (d) => slotOf(hourOf(d)), SLOTS.map((s) => s[0]));

// Best bucket: needs at least `min` past events to count, ranked by average registrations then show-up rate.
function best(rows, min = 2) {
  const ok = rows.filter((r) => r.events >= min);
  if (ok.length === 0) return null;
  return [...ok].sort((a, b) => b.avgRegistrations - a.avgRegistrations || (b.showUpRate || 0) - (a.showUpRate || 0))[0];
}

// Next `days` days from `from`: score each by the weekday's average draw, minus a penalty for events already planned that day.
// upcoming: [{ startsAt }]. Returns the top `n` dates, best first.
function suggest(weekdayRows, upcoming, from, days = 28, n = 3) {
  const busy = new Map();
  for (const e of upcoming) busy.set(dayKey(e.startsAt), (busy.get(dayKey(e.startsAt)) || 0) + 1);
  const peak = Math.max(1, ...weekdayRows.map((r) => r.avgRegistrations));
  const out = [];
  for (let i = 1; i <= days; i += 1) {
    const d = new Date(new Date(from).getTime() + i * 86400000);
    const wd = weekdayOf(d);
    const row = weekdayRows[wd];
    const planned = busy.get(dayKey(d)) || 0;
    const draw = row.events >= 2 ? row.avgRegistrations / peak : 0.4;
    const score = Math.round((draw * 100 - planned * 25) * 10) / 10;
    const why = [];
    if (row.events >= 2) why.push(`${WEEKDAYS[wd]}s average ${row.avgRegistrations} registrations`);
    else why.push(`not enough past ${WEEKDAYS[wd]} events to judge`);
    why.push(planned === 0 ? 'nothing else planned that day' : `${planned} other event${planned === 1 ? '' : 's'} already that day`);
    out.push({ date: dayKey(d), weekday: WEEKDAYS[wd], score, planned, reason: why.join('; ') });
  }
  return out.sort((a, b) => b.score - a.score || a.date.localeCompare(b.date)).slice(0, n);
}

module.exports = { WEEKDAYS, SLOTS, weekdayOf, hourOf, slotOf, dayKey, byWeekday, bySlot, best, suggest };
