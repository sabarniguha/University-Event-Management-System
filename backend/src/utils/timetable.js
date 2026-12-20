// Class timetable rules (pure, no database).
const DAY = 24 * 3600 * 1000;
const DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const clean = (v, max) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const campusTz = () => process.env.CAMPUS_TIMEZONE || 'Asia/Kolkata';

// "09:30" -> 570, or null.
function toMin(t) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim());
  if (!m) return null;
  const h = +m[1]; const mi = +m[2];
  return h > 23 || mi > 59 ? null : h * 60 + mi;
}
const fromMin = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

function parseSlot(body) {
  const b = body || {};
  const weekday = Number(b.weekday);
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) return { error: 'Pick a day of the week.' };
  const startMin = toMin(b.start); const endMin = toMin(b.end);
  if (startMin === null || endMin === null) return { error: 'Enter the start and end time.' };
  if (endMin <= startMin) return { error: 'The class must end after it starts.' };
  const title = clean(b.title, 60);
  if (title.length < 2) return { error: 'Name the class.' };
  return { data: { weekday, startMin, endMin, title } };
}

// Minutes the time zone is ahead of UTC at this moment (India: 330).
function tzOffsetMin(date, tz = campusTz()) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(date).map((x) => [x.type, x.value]));
    return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - date.getTime()) / 60000);
  } catch (e) { return 330; }
}

// Which of a student's weekly classes overlap an event (checked day by day, up to 14 days).
function clashes(slots, startsAt, endsAt, tz = campusTz()) {
  const s = new Date(startsAt); const e = new Date(endsAt);
  if (!(s < e)) return [];
  const off = tzOffsetMin(s, tz) * 60000;
  const ls = s.getTime() + off; const le = e.getTime() + off;
  const firstDay = Math.floor(ls / DAY); const lastDay = Math.min(Math.floor((le - 1) / DAY), firstDay + 13);
  const out = [];
  for (let d = firstDay; d <= lastDay; d += 1) {
    const weekday = ((new Date(d * DAY).getUTCDay() + 6) % 7) + 1;
    for (const sl of slots) {
      if (sl.weekday !== weekday) continue;
      const a = d * DAY + sl.startMin * 60000; const b = d * DAY + sl.endMin * 60000;
      if (a < le && b > ls && !out.some((o) => o.id === sl.id)) out.push({ id: sl.id, title: sl.title, day: DAYS[weekday], start: fromMin(sl.startMin), end: fromMin(sl.endMin) });
    }
  }
  return out;
}

const shape = (s) => ({ id: s.id, weekday: s.weekday, day: DAYS[s.weekday], start: fromMin(s.startMin), end: fromMin(s.endMin), title: s.title });

module.exports = { DAYS, toMin, fromMin, parseSlot, tzOffsetMin, clashes, shape, campusTz };
