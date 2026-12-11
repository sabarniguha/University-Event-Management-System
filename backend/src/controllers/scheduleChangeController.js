const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const razorpay = require('../utils/razorpay');
const { parseId } = require('../utils/validators');
const { notify, notifyAdmins } = require('../utils/notify');
const { emailUsers } = require('../utils/emailUsers');
const { audit } = require('../utils/audit');
const { promoteWaitlist } = require('../utils/waitlist');

const RECENT_MS = 14 * 86400000;
const shape = (c) => ({ id: c.id, changedAt: c.changedAt, freeUntil: c.freeUntil, old: { startsAt: c.oldStartsAt, endsAt: c.oldEndsAt, venue: c.oldVenue }, new: { startsAt: c.newStartsAt, endsAt: c.newEndsAt, venue: c.newVenue } });

async function latest(eventId, now) {
  return prisma.eventScheduleChange.findFirst({ where: { eventId, changedAt: { gt: new Date(now.getTime() - RECENT_MS) } }, orderBy: { changedAt: 'desc' } });
}

// GET /api/schedule-changes/event/:eventId - the latest recent change, and whether this student may still cancel for free.
const forEvent = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const now = new Date();
  const change = await latest(eventId, now);
  if (!change) return res.json({ change: null, canFreeCancel: false });
  let canFreeCancel = false;
  if (req.user.role === 'STUDENT' && change.freeUntil > now) {
    const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId: req.user.id } }, select: { status: true } });
    canFreeCancel = Boolean(reg && reg.status === 'REGISTERED');
  }
  res.json({ change: shape(change), canFreeCancel });
});

// POST /api/schedule-changes/event/:eventId/free-cancel (students) - give the seat up after a schedule change, with a full refund.
const freeCancel = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const now = new Date();
  const change = await latest(eventId, now);
  if (!change || change.freeUntil <= now) throw new HttpError(409, 'Free cancellation is not available for this event');
  const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId: req.user.id } } });
  if (!reg || reg.status !== 'REGISTERED') throw new HttpError(409, 'You do not hold a seat for this event');
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, title: true } });

  await prisma.$transaction(async (tx) => {
    const done = await tx.registration.updateMany({ where: { id: reg.id, status: 'REGISTERED' }, data: { status: 'CANCELLED' } });
    if (done.count === 0) throw new HttpError(409, 'Your registration has already changed');
    await tx.attendance.deleteMany({ where: { registrationId: reg.id } });
    await promoteWaitlist(tx, eventId);
  }, { isolationLevel: 'Serializable' });
  await audit(req, 'registration.free_cancel', 'Registration', reg.id, { eventId });

  // Full refund of what this seat cost (claimed first, so it can never be refunded twice).
  let refund = 'NONE';
  const payment = await prisma.payment.findFirst({ where: { userId: req.user.id, eventId, status: 'PAID', registrationId: reg.id }, orderBy: { id: 'desc' } });
  if (payment) {
    const claimed = await prisma.payment.updateMany({ where: { id: payment.id, status: 'PAID' }, data: { status: 'NEEDS_REFUND' } });
    if (claimed.count === 1) {
      refund = 'PENDING';
      try {
        await razorpay.refund(payment.paymentId);
        await prisma.payment.update({ where: { id: payment.id }, data: { status: 'REFUNDED' } });
        refund = 'REFUNDED';
        await notify(prisma, [req.user.id], { title: 'Refund on its way', message: `You cancelled "${event.title}" after its schedule changed, so your ₹${payment.amount / 100} is being refunded. It reaches your account in a few working days.`, link: '/student/payments', type: 'PAYMENT', refKey: `schedulerefund:${payment.id}` });
        emailUsers(req.user.id, { subject: `Refund for "${event.title}"`, text: `You cancelled "${event.title}" after its schedule changed. Your ₹${payment.amount / 100} is being refunded and reaches your account in a few working days.` });
      } catch (e) {
        console.error('[schedule free-cancel] refund failed:', e.message);
        await notifyAdmins(prisma, { title: 'Refund needed after a schedule change', message: `A student cancelled "${event.title}" after its schedule changed. Refund ₹${payment.amount / 100} from the Payments page.`, link: '/admin/payments', type: 'PAYMENT', refKey: `schedulerefund:${payment.id}:admin` }).catch(() => {});
      }
    }
  }
  res.json({ cancelled: true, refund });
});

// POST /api/schedule-changes/run  (admins) - runs the schedule check right now and says what it saw for each event.
const { watchSchedules } = require('../utils/scheduleWatch');
const runNow = asyncHandler(async (req, res) => {
  res.json(await watchSchedules());
});

module.exports = { forEvent, freeCancel, latest, runNow };
