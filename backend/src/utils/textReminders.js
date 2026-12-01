const prisma = require('./prismaClient');
const messaging = require('./messaging');

// "Starts in about an hour" reminder as an SMS and/or WhatsApp message, only for students who switched it on in Settings,
// have a phone number, and are registered. Each person gets each reminder once per channel (MessageLog).
const WINDOW_MIN = 65;
let running = false;

const wants = (prefs, channel) => Boolean(prefs && prefs[channel] === true);

async function sendTextReminders(now = new Date()) {
  const on = messaging.configured();
  if ((!on.sms && !on.whatsapp) || running) return { sent: 0 };
  running = true;
  let sent = 0;
  try {
    const events = await prisma.event.findMany({
      where: { status: 'PUBLISHED', startsAt: { gt: now, lte: new Date(now.getTime() + WINDOW_MIN * 60 * 1000) } },
      select: { id: true, title: true, startsAt: true, venue: true, mode: true },
    });
    for (const event of events) {
      const regs = await prisma.registration.findMany({
        where: { eventId: event.id, status: 'REGISTERED', user: { isActive: true, phone: { not: null } } },
        select: { userId: true, user: { select: { phone: true, notificationPrefs: true } } },
        take: 5000,
      });
      const refKey = `text1h:${event.id}`;
      const logged = await prisma.messageLog.findMany({ where: { refKey, userId: { in: regs.map((r) => r.userId) } }, select: { userId: true, channel: true } });
      const had = new Set(logged.map((l) => `${l.userId}:${l.channel}`));
      const when = event.startsAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
      const place = event.mode === 'ONLINE' ? 'online' : `at ${event.venue}`;
      const body = `UniEvents: "${event.title}" starts at ${when} ${place}. Keep your QR ticket ready.`.slice(0, 300);

      for (const r of regs) {
        const phone = messaging.normalizePhone(r.user.phone);
        if (!phone) continue;
        for (const channel of ['sms', 'whatsapp']) {
          if (!on[channel] || !wants(r.user.notificationPrefs, channel) || had.has(`${r.userId}:${channel}`)) continue;
          // Sequential on purpose: keeps provider rate limits happy.
          // eslint-disable-next-line no-await-in-loop
          const ok = await (channel === 'sms' ? messaging.sendSms(phone, body) : messaging.sendWhatsapp(phone, body));
          // eslint-disable-next-line no-await-in-loop
          await prisma.messageLog.createMany({ data: [{ userId: r.userId, channel, refKey, ok }], skipDuplicates: true });
          if (ok) sent += 1;
        }
      }
    }
  } finally {
    running = false;
  }
  return { sent };
}

let timer = null;
function startTextReminderJob() {
  if (timer) return;
  const run = () => sendTextReminders().catch((e) => console.error('[textReminders] failed:', e.message));
  setTimeout(run, 60 * 1000);
  timer = setInterval(run, 5 * 60 * 1000);
  timer.unref();
}

module.exports = { sendTextReminders, startTextReminderJob };
