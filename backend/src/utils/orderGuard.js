const prisma = require('./prismaClient');
const HttpError = require('./httpError');

const WINDOW_MS = 3 * 60 * 1000;
const MESSAGE = 'A payment for this event is already in progress. Finish it in the payment window, or try again in a few minutes. Do not pay in two tabs.';

// One payment at a time per student and event: a second checkout opened within minutes of the first is refused,
// which is how a student ends up paying twice. A genuine retry after a failed attempt works after a short wait.
async function blockParallelOrder(req, res, next) {
  try {
    if (req.user && req.user.role === 'STUDENT') {
      const eventId = Number.parseInt(req.params.eventId, 10);
      if (Number.isInteger(eventId)) {
        const recent = await prisma.payment.findFirst({ where: { userId: req.user.id, eventId, status: 'CREATED', createdAt: { gt: new Date(Date.now() - WINDOW_MS) } }, select: { id: true } });
        if (recent) throw new HttpError(409, MESSAGE);
      }
    }
    next();
  } catch (e) { next(e); }
}

module.exports = { blockParallelOrder, MESSAGE };
