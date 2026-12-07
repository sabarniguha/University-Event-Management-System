const prisma = require('./prismaClient');
const razorpay = require('./razorpay');
const { notify, notifyAdmins } = require('./notify');
const { emailUsers } = require('./emailUsers');

const DAY = 86400000;
let running = false;

// Two PAID payments tied to the same registration mean the student paid twice for one seat
// (for example checkout opened in two tabs). Keeps the first and returns the extra ones.
function extras(payments) {
  const byReg = new Map();
  for (const p of payments) {
    if (!p.registrationId) continue;
    if (!byReg.has(p.registrationId)) byReg.set(p.registrationId, []);
    byReg.get(p.registrationId).push(p);
  }
  const out = [];
  for (const list of byReg.values()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => new Date(a.paidAt || a.createdAt) - new Date(b.paidAt || b.createdAt) || a.id - b.id);
    out.push(...sorted.slice(1));
  }
  return out;
}

// Refunds every duplicate payment. Each one is claimed first (PAID -> NEEDS_REFUND), so it can never be refunded twice;
// if Razorpay fails it stays "needs refund" for an admin on the Payments page.
async function refundDuplicates(now = new Date()) {
  if (!razorpay.enabled() || running) return { refunded: 0 };
  running = true;
  let refunded = 0;
  try {
    const recent = await prisma.payment.findMany({
      where: { status: 'PAID', registrationId: { not: null }, paymentId: { not: null }, createdAt: { gte: new Date(now.getTime() - 30 * DAY) } },
      select: { id: true, userId: true, eventId: true, amount: true, paymentId: true, registrationId: true, paidAt: true, createdAt: true, event: { select: { title: true } } },
      take: 2000,
    });
    for (const p of extras(recent)) {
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
        await notify(prisma, [p.userId], { title: 'Extra payment refunded', message: `You paid twice for "${p.event.title}". The extra ₹${rupees} is being refunded and reaches your account in a few working days.`, link: '/student/payments', type: 'PAYMENT', refKey: `duppay:${p.id}` });
        emailUsers(p.userId, { subject: 'Your extra payment is being refunded', text: `You paid twice for "${p.event.title}". The extra ₹${rupees} is being refunded. It reaches your account in a few working days.` });
      } catch (e) {
        console.error('[duplicatePayments] refund failed:', e.message);
        // eslint-disable-next-line no-await-in-loop
        await notifyAdmins(prisma, { title: 'Extra payment needs a refund', message: `A student paid twice for "${p.event.title}". Refund ₹${rupees} (payment ${p.paymentId}) from the Payments page.`, link: '/admin/payments', type: 'PAYMENT', refKey: `duppay:${p.id}:admin` }).catch(() => {});
      }
    }
  } finally {
    running = false;
  }
  return { refunded };
}

let timer = null;
function startDuplicatePaymentJob() {
  if (timer) return;
  const run = () => refundDuplicates().catch((e) => console.error('[duplicatePayments] failed:', e.message));
  setTimeout(run, 120 * 1000);
  timer = setInterval(run, 10 * 60 * 1000);
  timer.unref();
}

module.exports = { extras, refundDuplicates, startDuplicatePaymentJob };
