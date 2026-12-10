const prisma = require('./prismaClient');
const { notify } = require('./notify');

let running = false;

// Delivers every capsule that is due and whose event has ended. Each capsule is marked delivered first (so it can never be
// sent twice), then the student gets it as an in-app notification (and a push when enabled). Safe to run as often as you like.
async function deliverDueCapsules(now = new Date()) {
  if (running) return { delivered: 0 };
  running = true;
  let delivered = 0;
  try {
    const due = await prisma.eventCapsule.findMany({ where: { deliveredAt: null, deliverAt: { lte: now }, event: { endsAt: { lte: now } } }, include: { event: { select: { id: true, title: true } } }, take: 200 });
    for (const c of due) {
      // eslint-disable-next-line no-await-in-loop
      const claimed = await prisma.eventCapsule.updateMany({ where: { id: c.id, deliveredAt: null }, data: { deliveredAt: now } });
      if (claimed.count === 0) continue;
      try {
        // eslint-disable-next-line no-await-in-loop
        await notify(prisma, [c.userId], { title: `A note from you: ${c.event.title}`, message: `You wrote this to yourself: "${c.message}"`, link: '/student/capsules', type: 'GENERAL', refKey: `capsule:${c.id}` });
        delivered += 1;
      } catch (e) { console.error('[capsules] could not notify:', e.message); }
    }
  } finally {
    running = false;
  }
  return { delivered };
}

// Admin test tool: delivers one student's sealed capsules right now (the text goes only to that student's notifications,
// never back to the admin). Returns how many were delivered.
async function deliverNowFor(userId, now = new Date()) {
  const rows = await prisma.eventCapsule.findMany({ where: { userId, deliveredAt: null }, include: { event: { select: { id: true, title: true } } }, take: 50 });
  let delivered = 0;
  for (const c of rows) {
    // eslint-disable-next-line no-await-in-loop
    const claimed = await prisma.eventCapsule.updateMany({ where: { id: c.id, deliveredAt: null }, data: { deliveredAt: now } });
    if (claimed.count === 0) continue;
    // eslint-disable-next-line no-await-in-loop
    await notify(prisma, [c.userId], { title: `A note from you: ${c.event.title}`, message: `You wrote this to yourself: "${c.message}"`, link: '/student/capsules', type: 'GENERAL', refKey: `capsule:${c.id}` });
    delivered += 1;
  }
  return { delivered };
}

let timer = null;
function startCapsuleJob() {
  if (timer) return;
  const run = () => deliverDueCapsules().catch((e) => console.error('[capsules] failed:', e.message));
  setTimeout(run, 180 * 1000);
  timer = setInterval(run, 30 * 60 * 1000);
  timer.unref();
}

module.exports = { deliverDueCapsules, deliverNowFor, startCapsuleJob };
