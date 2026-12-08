const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const razorpay = require('../utils/razorpay');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const { emailUsers } = require('../utils/emailUsers');
const { audit } = require('../utils/audit');

// Paid payments whose student no longer holds a seat (their registration for that event is CANCELLED) and were never refunded.
async function cancelledPaid(eventId) {
  const regs = await prisma.registration.findMany({ where: { status: 'CANCELLED', ...(eventId ? { eventId } : {}), event: { fee: { gt: 0 } } }, select: { eventId: true, userId: true }, take: 5000 });
  if (regs.length === 0) return [];
  const key = new Set(regs.map((r) => `${r.eventId}:${r.userId}`));
  const payments = await prisma.payment.findMany({
    where: { status: 'PAID', paymentId: { not: null }, ...(eventId ? { eventId } : {}), userId: { in: [...new Set(regs.map((r) => r.userId))] } },
    select: { id: true, userId: true, eventId: true, amount: true, paymentId: true, event: { select: { id: true, title: true } } },
    take: 5000,
  });
  return payments.filter((p) => key.has(`${p.eventId}:${p.userId}`));
}

// GET /api/refund-bulk/cancelled-paid  (admins) - events with money still held for students who cancelled.
const summary = asyncHandler(async (req, res) => {
  const list = await cancelledPaid(null);
  const byEvent = new Map();
  for (const p of list) {
    const e = byEvent.get(p.eventId) || { eventId: p.eventId, title: p.event.title, count: 0, amount: 0 };
    e.count += 1; e.amount += p.amount;
    byEvent.set(p.eventId, e);
  }
  res.json({ events: [...byEvent.values()].sort((a, b) => b.amount - a.amount), enabled: razorpay.enabled() });
});

// POST /api/refund-bulk/event/:eventId  (admins) - refunds all of them for one event. Each payment is claimed first,
// so nothing is refunded twice; failures stay "needs refund" and are counted. Open refund requests for them are closed as approved.
const refundEvent = asyncHandler(async (req, res) => {
  if (!razorpay.enabled()) throw new HttpError(400, 'Online payments are not enabled');
  const eventId = parseId(req.params.eventId, 'event id');
  const list = await cancelledPaid(eventId);
  let refunded = 0; let failed = 0;
  for (const p of list) {
    const claimed = await prisma.payment.updateMany({ where: { id: p.id, status: 'PAID' }, data: { status: 'NEEDS_REFUND' } });
    if (claimed.count === 0) continue;
    try {
      await razorpay.refund(p.paymentId);
      await prisma.payment.update({ where: { id: p.id }, data: { status: 'REFUNDED' } });
      refunded += 1;
      await prisma.refundRequest.updateMany({ where: { paymentId: p.id, status: 'PENDING' }, data: { status: 'APPROVED', decidedById: req.user.id, decidedAt: new Date(), decisionNote: 'Refunded by the admin.' } });
      await notify(prisma, [p.userId], { title: 'Refund sent', message: `Your ₹${p.amount / 100} for "${p.event.title}" is being refunded. It reaches your account in a few working days.`, link: '/student/payments', type: 'PAYMENT', refKey: `bulkrefund:${p.id}` });
      emailUsers(p.userId, { subject: `Refund for "${p.event.title}"`, text: `Your payment of ₹${p.amount / 100} for "${p.event.title}" is being refunded. It reaches your account in a few working days.` });
    } catch (e) {
      failed += 1;
      console.error('[bulk-refund] failed:', e.message);
    }
  }
  await audit(req, 'refund.bulk', 'Event', eventId, { refunded, failed });
  res.json({ refunded, failed });
});

module.exports = { summary, refundEvent, cancelledPaid };
