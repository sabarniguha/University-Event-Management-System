const prisma = require('./prismaClient');
const { notify } = require('./notify');

const DAY = 86400000;
const FREE_WINDOW_MS = 3 * DAY;
let running = false;

const ist = (d) => new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });

// A real move: start or end shifted by a minute or more, or a different venue.
function isChange(snap, ev) {
  return Math.abs(new Date(snap.startsAt) - new Date(ev.startsAt)) >= 60000
    || Math.abs(new Date(snap.endsAt) - new Date(ev.endsAt)) >= 60000
    || String(snap.venue).trim() !== String(ev.venue).trim();
}

// Free cancellation lasts 3 days from the change, but never past the new start.
const freeUntilFor = (now, newStartsAt) => new Date(Math.min(now.getTime() + FREE_WINDOW_MS, new Date(newStartsAt).getTime()));

// Plain-words description of what moved.
function describe(snap, ev) {
  const parts = [];
  if (Math.abs(new Date(snap.startsAt) - new Date(ev.startsAt)) >= 60000 || Math.abs(new Date(snap.endsAt) - new Date(ev.endsAt)) >= 60000) parts.push(`Time: ${ist(snap.startsAt)} to ${ist(ev.startsAt)}`);
  if (String(snap.venue).trim() !== String(ev.venue).trim()) parts.push(`Venue: ${snap.venue} to ${ev.venue}`);
  return parts.join('. ');
}

// Notices when a published event's date, time or venue moves and records it, so students are told exactly what changed and
// may cancel for a full refund for 3 days. First sight of an event only stores its schedule (nothing is announced).
// Safe to run as often as you like.
async function watchSchedules(now = new Date()) {
  if (running) return { changes: 0 };
  running = true;
  let changes = 0;
  const report = [];
  try {
    const events = await prisma.event.findMany({
      where: { status: 'PUBLISHED', endsAt: { gt: now } },
      select: { id: true, title: true, startsAt: true, endsAt: true, venue: true, fee: true, scheduleSnapshot: true },
      take: 1000,
    });
    for (const ev of events) {
      const snap = ev.scheduleSnapshot;
      const current = { startsAt: ev.startsAt, endsAt: ev.endsAt, venue: ev.venue };
      if (!snap) {
        // eslint-disable-next-line no-await-in-loop
        await prisma.eventScheduleSnapshot.upsert({ where: { eventId: ev.id }, create: { eventId: ev.id, ...current }, update: current });
        report.push({ id: ev.id, title: ev.title, venue: ev.venue, result: 'schedule stored (first look)' });
        continue;
      }
      if (!isChange(snap, ev)) { report.push({ id: ev.id, title: ev.title, venue: ev.venue, result: 'unchanged' }); continue; }
      const freeUntil = freeUntilFor(now, ev.startsAt);
      // eslint-disable-next-line no-await-in-loop
      await prisma.eventScheduleChange.create({ data: { eventId: ev.id, oldStartsAt: snap.startsAt, oldEndsAt: snap.endsAt, oldVenue: snap.venue, newStartsAt: ev.startsAt, newEndsAt: ev.endsAt, newVenue: ev.venue, changedAt: now, freeUntil } });
      // eslint-disable-next-line no-await-in-loop
      await prisma.eventScheduleSnapshot.update({ where: { eventId: ev.id }, data: current });
      changes += 1;
      report.push({ id: ev.id, title: ev.title, venue: ev.venue, result: `CHANGED (${describe(snap, ev)})` });
      // eslint-disable-next-line no-await-in-loop
      const regs = await prisma.registration.findMany({ where: { eventId: ev.id, status: 'REGISTERED' }, select: { userId: true }, take: 5000 });
      const free = freeUntil > now ? ` If it no longer suits you, you can cancel for free${ev.fee > 0 ? ' with a full refund' : ''} until ${ist(freeUntil)}.` : '';
      // eslint-disable-next-line no-await-in-loop
      await notify(prisma, regs.map((r) => r.userId), { title: `"${ev.title}" has changed`, message: `${describe(snap, ev)}.${free}`, link: `/events/${ev.id}`, type: 'EVENT', refKey: `schedule:${ev.id}:${now.getTime()}` });
    }
  } finally {
    running = false;
  }
  return { changes, checked: report.length, report: report.slice(0, 60) };
}

let timer = null;
function startScheduleWatch() {
  if (timer) return;
  const run = () => watchSchedules().catch((e) => console.error('[scheduleWatch] failed:', e.message));
  setTimeout(run, 90 * 1000);
  timer = setInterval(run, 5 * 60 * 1000);
  timer.unref();
}

module.exports = { watchSchedules, startScheduleWatch, isChange, describe, freeUntilFor, FREE_WINDOW_MS };
