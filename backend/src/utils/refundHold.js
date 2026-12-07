const prisma = require('./prismaClient');
const HttpError = require('./httpError');

// A student who asked for a refund can not register or pay for the same event again while that request is open:
// waiting for a decision, or approved but the money has not gone back yet. Declined or refunded requests release the hold.
async function openRefund(userId, eventId) {
  const rows = await prisma.refundRequest.findMany({ where: { userId, eventId, status: { in: ['PENDING', 'APPROVED'] } }, include: { payment: { select: { status: true } } }, take: 5 });
  return rows.find((r) => r.status === 'PENDING' || (r.payment && r.payment.status !== 'REFUNDED')) || null;
}

const MESSAGE = 'You asked for a refund for this event. You can register or pay again once the request is decided.';

// Express middleware for the register and pay routes (students only; everyone else passes straight through).
async function blockWhileRefundOpen(req, res, next) {
  try {
    if (req.user && req.user.role === 'STUDENT') {
      const eventId = Number.parseInt(req.params.eventId, 10);
      if (Number.isInteger(eventId) && (await openRefund(req.user.id, eventId))) throw new HttpError(409, MESSAGE);
    }
    next();
  } catch (e) { next(e); }
}

module.exports = { openRefund, blockWhileRefundOpen, MESSAGE };
