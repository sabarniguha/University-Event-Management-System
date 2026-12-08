const prisma = require('./prismaClient');
const HttpError = require('./httpError');

// An event that has taken money can not be deleted: that would erase the payment records and leave students unrefunded.
// It has to be cancelled instead, which refunds everyone who paid.
async function blockDeleteWithPayments(req, res, next) {
  try {
    const eventId = Number.parseInt(req.params.id, 10);
    if (Number.isInteger(eventId)) {
      const held = await prisma.payment.count({ where: { eventId, status: { in: ['PAID', 'NEEDS_REFUND'] } } });
      if (held > 0) throw new HttpError(409, 'This event has payments, so it can not be deleted. Cancel it instead and every student who paid is refunded automatically.');
    }
    next();
  } catch (e) { next(e); }
}

module.exports = { blockDeleteWithPayments };
