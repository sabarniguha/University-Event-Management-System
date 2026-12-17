const { z } = require('zod');
const asyncHandler = require('../utils/asyncHandler');
const prisma = require('../utils/prismaClient');
const razorpay = require('../utils/razorpay');
const { findClashes } = require('../utils/venueClash');
const H = require('../utils/eventHealth');

const date = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : v), z.coerce.date().nullable().optional());
const num = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : v), z.coerce.number().nullable().optional());
const body = z.object({
  id: z.coerce.number().int().positive().optional(),
  title: z.string().max(300).optional(),
  description: z.string().max(6000).optional(),
  venue: z.string().max(300).optional(),
  mode: z.enum(['OFFLINE', 'ONLINE', 'HYBRID']).optional(),
  onlineUrl: z.string().max(600).nullable().optional(),
  registrationUrl: z.string().max(600).nullable().optional(),
  bannerUrl: z.string().max(600).nullable().optional(),
  startsAt: date, endsAt: date, registrationDeadline: date, earlyBirdUntil: date,
  capacity: num, fee: num, earlyBirdFee: num, refundCutoffHours: num, teamMin: num, teamMax: num,
  allowRefundRequests: z.boolean().optional(),
  department: z.string().max(100).nullable().optional(),
  eligibility: z.string().max(1500).nullable().optional(),
  requirements: z.string().max(1500).nullable().optional(),
  terms: z.string().max(4000).nullable().optional(),
  contactEmail: z.string().max(200).nullable().optional(),
  contactPhone: z.string().max(50).nullable().optional(),
  agenda: z.array(z.any()).max(60).optional(),
  faqs: z.array(z.any()).max(60).optional(),
  tzOffsetMin: z.coerce.number().int().min(-840).max(840).optional(),
}).passthrough();

// POST /api/event-health/check  (organiser / admin) - the draft as typed in the form; nothing is saved.
const run = asyncHandler(async (req, res) => {
  const d = body.parse(req.body || {});
  let clashes = [];
  if (d.mode !== 'ONLINE' && d.venue && d.startsAt && d.endsAt && d.startsAt < d.endsAt) {
    clashes = await findClashes({ venue: d.venue, startsAt: d.startsAt, endsAt: d.endsAt, excludeId: d.id }).catch(() => []);
  }
  const me = await prisma.user.findUnique({ where: { id: req.user.id }, select: { email: true } }).catch(() => null);
  res.json(H.check(d, { now: new Date(), tzOffsetMin: d.tzOffsetMin, paymentsOn: razorpay.enabled(), clashes, userEmail: me && me.email }));
});

module.exports = { run };
