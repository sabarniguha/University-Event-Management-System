const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const lookup = require('../utils/razorpayLookup');
const { finalizePayment } = require('./paymentController');

// POST /api/payment-check/:id  (the student who owns the payment, or an admin)
// For a payment stuck as "pending": asks Razorpay what happened and, if the money was captured, completes it
// exactly as the normal checkout would (registration, ticket, email). Safe to call repeatedly.
const check = asyncHandler(async (req, res) => {
  if (!lookup.enabled()) throw new HttpError(404, 'Online payments are not enabled');
  const id = parseId(req.params.id, 'payment id');
  const payment = await prisma.payment.findUnique({ where: { id }, select: { id: true, userId: true, orderId: true, status: true } });
  if (!payment || (payment.userId !== req.user.id && req.user.role !== 'ADMIN')) throw new HttpError(404, 'Payment not found');
  if (payment.status !== 'CREATED') return res.json({ result: payment.status === 'PAID' ? 'PAID' : payment.status, changed: false });
  let items;
  try { items = await lookup.orderPayments(payment.orderId); } catch (e) {
    console.error('[payment-check] lookup failed:', e.message);
    throw new HttpError(502, 'Could not reach Razorpay right now. Please try again in a minute.');
  }
  const o = lookup.outcome(items);
  if (o.result === 'PAID') {
    const done = await finalizePayment(payment.orderId, o.paymentId);
    return res.json({ result: done.status === 'CREATED' ? 'NONE' : 'PAID', changed: true });
  }
  res.json({ result: o.result, changed: false });
});

// GET /api/payment-check/attempted  (students)
// Of my unfinished checkouts, the ones where a payment was really attempted at Razorpay (failed, or paid but not yet recorded).
// A checkout that was only opened and closed has no attempt and is left out. Money that did arrive is recorded on the spot.
const attempted = asyncHandler(async (req, res) => {
  if (!lookup.enabled()) return res.json({ pending: [], settled: 0 });
  const rows = await prisma.payment.findMany({ where: { userId: req.user.id, status: 'CREATED', createdAt: { gt: new Date(Date.now() - 3 * 86400000) } }, select: { id: true, orderId: true }, orderBy: { createdAt: 'desc' }, take: 8 });
  const pending = []; let settled = 0;
  for (const p of rows) {
    let o;
    try { o = lookup.outcome(await lookup.orderPayments(p.orderId)); } catch (e) { pending.push({ id: p.id, result: 'UNKNOWN' }); continue; }
    if (o.result === 'PAID') { try { await finalizePayment(p.orderId, o.paymentId); settled += 1; } catch (e) { pending.push({ id: p.id, result: 'UNKNOWN' }); } }
    else if (o.result !== 'NONE') pending.push({ id: p.id, result: o.result });
  }
  res.json({ pending, settled });
});

// GET /api/payment-check/attempted-all  (organisers: their events' payments; admins: all)
// Same idea for the staff views: which unfinished checkouts (last 3 days, newest 40) had a real payment attempt.
// Older or never-attempted ones are not "pending" and are left out. Captured money is recorded on the spot.
const attemptedAll = asyncHandler(async (req, res) => {
  if (!lookup.enabled()) return res.json({ ids: [], settled: 0 });
  const scope = req.user.role === 'ADMIN' ? {} : { event: { organizerId: req.user.id } };
  const rows = await prisma.payment.findMany({ where: { ...scope, status: 'CREATED', createdAt: { gt: new Date(Date.now() - 3 * 86400000) } }, select: { id: true, orderId: true }, orderBy: { createdAt: 'desc' }, take: 40 });
  const ids = []; let settled = 0;
  for (const p of rows) {
    let o;
    try { o = lookup.outcome(await lookup.orderPayments(p.orderId)); } catch (e) { ids.push(p.id); continue; }
    if (o.result === 'PAID') { try { await finalizePayment(p.orderId, o.paymentId); settled += 1; } catch (e) { ids.push(p.id); } }
    else if (o.result !== 'NONE') ids.push(p.id);
  }
  res.json({ ids, settled });
});

module.exports = { check, attempted, attemptedAll };
