const prisma = require('./prismaClient');
const { notify } = require('./notify');
const { emailUsers } = require('./emailUsers');
const { buildDigest } = require('./digest');
const { weekStart } = require('./quests');

// A weekly "what's on this week" message for people who switched it on in Settings (notificationPrefs.digest).
// It goes out from Monday 8 am India time, once per person per week (refKey digest:<week start>): as an in-app notification
// (and a browser push when enabled), plus an email when SMTP is set up. Safe to run as often as you like.
const SEND_AFTER_MS = 8 * 3600 * 1000;
let running = false;

async function sendWeeklyDigests(now = new Date()) {
  const start = weekStart(now);
  if (now.getTime() < start.getTime() + SEND_AFTER_MS || running) return { sent: 0 };
  running = true;
  let sent = 0;
  try {
    const refKey = `digest:${start.toISOString().slice(0, 10)}`;
    const events = await prisma.event.findMany({
      where: { status: 'PUBLISHED', startsAt: { gt: now, lte: new Date(now.getTime() + 7 * 86400000) } },
      orderBy: { startsAt: 'asc' }, take: 60,
      select: { id: true, title: true, category: true, startsAt: true, venue: true, mode: true },
    });
    const users = await prisma.user.findMany({
      where: { isActive: true, notificationPrefs: { path: ['digest'], equals: true } },
      select: { id: true, name: true }, orderBy: { id: 'asc' }, take: 5000,
    });
    for (let i = 0; i < users.length; i += 500) {
      const chunk = users.slice(i, i + 500);
      const ids = chunk.map((u) => u.id);
      // eslint-disable-next-line no-await-in-loop
      const [had, regs] = await Promise.all([
        prisma.notification.findMany({ where: { refKey, userId: { in: ids } }, select: { userId: true } }),
        events.length ? prisma.registration.findMany({ where: { userId: { in: ids }, status: 'REGISTERED', eventId: { in: events.map((e) => e.id) } }, select: { userId: true, eventId: true } }) : [],
      ]);
      const done = new Set(had.map((h) => h.userId));
      const mine = new Map();
      regs.forEach((r) => { if (!mine.has(r.userId)) mine.set(r.userId, new Set()); mine.get(r.userId).add(r.eventId); });
      for (const u of chunk) {
        if (done.has(u.id)) continue;
        const d = buildDigest({ events, mineIds: mine.get(u.id) || new Set(), name: u.name });
        // eslint-disable-next-line no-await-in-loop
        await notify(prisma, [u.id], { title: d.title, message: d.message, link: '/events', type: 'GENERAL', refKey });
        emailUsers([u.id], { subject: 'Your week on campus', text: d.text, link: '/events' });
        sent += 1;
      }
    }
  } finally {
    running = false;
  }
  return { sent };
}

let timer = null;
function startWeeklyDigestJob() {
  if (timer) return;
  const run = () => sendWeeklyDigests().catch((e) => console.error('[weeklyDigest] failed:', e.message));
  setTimeout(run, 90 * 1000);
  timer = setInterval(run, 30 * 60 * 1000);
  timer.unref();
}

module.exports = { sendWeeklyDigests, startWeeklyDigestJob };
