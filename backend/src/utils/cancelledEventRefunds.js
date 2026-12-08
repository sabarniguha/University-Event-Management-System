const prisma = require('./prismaClient');
const razorpay = require('./razorpay');
const { notify, notifyAdmins } = require('./notify');
const { emailUsers } = require('./emailUsers');

// When an event is cancelled the organiser could not deliver it, so every student who paid is refunded automatically.
// A 30 minute grace period lets an organiser who cancelled by mistake put the event back first (nothing is refunded then).
const GRACE_MS = 30 * 60 * 1000;
let running = false;

// Claims each payment first (PAID -> NEEDS_REFUND) so it can never be refunded twice; if Razorpay fails it stays
// "needs refund" and the admins are told. Returns how many were refunded.
async function refundCancelledEvents(now = new Date()) {
  if (!razorpay.enabled() || running) return { refunded: 0 };
  running = true;
  let refunded = 0;
  try {
    const payments = await prisma.payment.findMany({
      where: { status: 'PAID', paymentId: { not: null }, event: { status: 'CANCELLED', updatedAt: { lte: new Date(now.getTime() - GRACE_MS) } } },
      select: { id: true, userId: true, amount: true, paymentId: true, event: { select: { id: true, title: true } } },
      orderBy: { id: 'asc' },
      take: 100,
    });
    for (const p of payments) {
      // eslint-disable-next-line no-await-in-loop
      const claimed = await prisma.payment.updateMany({ where: { id: p.id, status: 'PAID' }, data: { status: 'NEEDS_REFUND' } });
      if (claimed.count === 0) continue;
      const rupees = p.amount / 100;
      try {
        // eslint-disable-next-line no-await-in-loop
        await razorpay.refund(p.paymentId);
        // eslint-disable-next-line no-await-in-loop
        await prisma.payment.update({ where: { id: p.id }, data: { status: 'REFUNDED' } });
        refunded += 1;
        // eslint-disable-next-line no-await-in-loop
        await notify(prisma, [p.userId], { title: 'Refund for a cancelled event', message: `"${p.event.title}" was cancelled, so your ₹${rupees} is being refunded. It reaches your account in a few working days.`, link: '/student/payments', type: 'PAYMENT', refKey: `cancelrefund:${p.id}` });
        emailUsers(p.userId, { subject: `Refund for "${p.event.title}"`, text: `"${p.event.title}" was cancelled, so your payment of ₹${rupees} is being refunded. It reaches your account in a few working days.` });
      } catch (e) {
        console.error('[cancelledEventRefunds] refund failed:', e.message);
        // eslint-disable-next-line no-await-in-loop
        await notifyAdmins(prisma, { title: 'Refund needed for a cancelled event', message: `"${p.event.title}" was cancelled. Refund ₹${rupees} (payment ${p.paymentId}) from the Payments page.`, link: '/admin/payments', type: 'PAYMENT', refKey: `cancelrefund:${p.id}:admin` }).catch(() => {});
      }
    }
  } finally {
    running = false;
  }
  return { refunded };
}

let timer = null;
function startCancelledEventRefundJob() {
  if (timer) return;
  const run = () => refundCancelledEvents().catch((e) => console.error('[cancelledEventRefunds] failed:', e.message));
  setTimeout(run, 150 * 1000);
  timer = setInterval(run, 10 * 60 * 1000);
  timer.unref();
}

module.exports = { refundCancelledEvents, startCancelledEventRefundJob, GRACE_MS };
