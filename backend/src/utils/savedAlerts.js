const prisma = require('./prismaClient');
const { notify } = require('./notify');

const HOLD = ['REGISTERED', 'WAITLISTED', 'PENDING', 'AWAITING_PAYMENT'];
const SEAT_HOLD = ['REGISTERED', 'AWAITING_PAYMENT'];
let running = false;

const ist = (d) => new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });

// "Few seats": at most 3 left, or 10% of the capacity, whichever is more (but at least one left).
const fewSeatsLimit = (capacity) => Math.max(3, Math.ceil(capacity * 0.1));

// Which alerts does an upcoming event need right now? seatsTaken = seats held (registered or awaiting payment).
function alertsFor(event, seatsTaken, now = new Date()) {
  const out = [];
  const deadline = event.registrationDeadline ? new Date(event.registrationDeadline) : null;
  if (deadline && deadline > now && deadline - now <= 24 * 3600 * 1000) out.push('closing');
  const left = event.capacity - seatsTaken;
  if (left >= 1 && left <= fewSeatsLimit(event.capacity)) out.push('seats');
  return out;
}

function message(kind, event, seatsLeft) {
  if (kind === 'closing') return { title: 'Registration closing soon', message: `Registration for "${event.title}", an event you saved, closes ${ist(event.registrationDeadline)}.` };
  return { title: 'Seats are running out', message: `Only ${seatsLeft} seat${seatsLeft === 1 ? '' : 's'} left for "${event.title}", an event you saved.` };
}

// Tells students who saved an event (and have not registered for it) when registration is about to close or seats are
// nearly gone. Each person gets each alert once per event (notify refKey). Safe to run as often as you like.
async function sendSavedAlerts(now = new Date()) {
  if (running) return { alerts: 0 };
  running = true;
  let alerts = 0;
  try {
    const events = await prisma.event.findMany({
      where: { status: 'PUBLISHED', startsAt: { gt: now }, savedBy: { some: {} } },
      select: { id: true, title: true, capacity: true, registrationDeadline: true },
      take: 500,
    });
    if (events.length === 0) return { alerts: 0 };
    const taken = await prisma.registration.groupBy({ by: ['eventId'], where: { eventId: { in: events.map((e) => e.id) }, status: { in: SEAT_HOLD } }, _count: { _all: true } });
    const takenBy = new Map(taken.map((t) => [t.eventId, t._count._all]));
    const todo = events.map((e) => ({ e, kinds: alertsFor(e, takenBy.get(e.id) || 0, now) })).filter((x) => x.kinds.length > 0);
    for (const { e, kinds } of todo) {
      // eslint-disable-next-line no-await-in-loop
      const [saved, holders] = await Promise.all([
        prisma.savedEvent.findMany({ where: { eventId: e.id }, select: { userId: true }, take: 5000 }),
        prisma.registration.findMany({ where: { eventId: e.id, status: { in: HOLD } }, select: { userId: true }, take: 5000 }),
      ]);
      const held = new Set(holders.map((h) => h.userId));
      const who = saved.map((s) => s.userId).filter((id) => !held.has(id));
      if (who.length === 0) continue;
      const left = e.capacity - (takenBy.get(e.id) || 0);
      for (const kind of kinds) {
        // eslint-disable-next-line no-await-in-loop
        await notify(prisma, who, { ...message(kind, e, left), link: `/events/${e.id}`, type: 'EVENT', refKey: `savedalert:${kind}:${e.id}` });
        alerts += 1;
      }
    }
  } finally {
    running = false;
  }
  return { alerts };
}

let timer = null;
function startSavedAlertJob() {
  if (timer) return;
  const run = () => sendSavedAlerts().catch((e) => console.error('[savedAlerts] failed:', e.message));
  setTimeout(run, 210 * 1000);
  timer = setInterval(run, 15 * 60 * 1000);
  timer.unref();
}

module.exports = { sendSavedAlerts, startSavedAlertJob, alertsFor, fewSeatsLimit, message };
