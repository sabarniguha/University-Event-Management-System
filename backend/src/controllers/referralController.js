const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { shortName } = require('../utils/rewards');
const R = require('../utils/referrals');

// GET /api/referrals/me
const me = asyncHandler(async (req, res) => {
  const [made, from] = await Promise.all([
    prisma.referral.findMany({ where: { referrerId: req.user.id }, include: { referred: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.referral.findUnique({ where: { referredId: req.user.id }, include: { referrer: { select: { name: true } } } }),
  ]);
  const rewardedFriends = made.filter((r) => r.status === 'REWARDED').length;
  const wasRewarded = Boolean(from && from.status === 'REWARDED');
  res.json({
    code: R.makeCode(req.user.id),
    stats: { joined: made.length, rewarded: rewardedFriends, bonusPoints: R.bonusPoints({ rewardedFriends, wasRewarded }) },
    invitedBy: from ? { name: shortName(from.referrer.name), rewarded: wasRewarded } : null,
    friends: made.map((r) => ({ name: shortName(r.referred.name), status: r.status, joinedAt: r.createdAt })),
    rules: { ...R.BONUS, claimDays: R.CLAIM_DAYS },
  });
});

// POST /api/referrals/claim { code } - used once, by a student who has just signed up through an invite link.
const claim = asyncHandler(async (req, res) => {
  const { code } = z.object({ code: z.string().trim().min(3).max(30) }).parse(req.body);
  const referrerId = R.parseCode(code);
  if (!referrerId) throw new HttpError(400, 'That invite link is not valid.');
  const [referrer, mine, existing] = await Promise.all([
    prisma.user.findUnique({ where: { id: referrerId }, select: { id: true, name: true, role: true, isActive: true } }),
    prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, createdAt: true } }),
    prisma.referral.findUnique({ where: { referredId: req.user.id } }),
  ]);
  const p = R.claimProblem({ referrer, me: mine, existing });
  if (p) throw new HttpError(409, p);
  await prisma.referral.create({ data: { referrerId, referredId: req.user.id } });
  res.status(201).json({ referrer: shortName(referrer.name), bonus: R.BONUS.friend });
});

// GET /api/referrals/leaderboard - the students who brought in the most friends who attended
const leaderboard = asyncHandler(async (req, res) => {
  const groups = await prisma.referral.groupBy({ by: ['referrerId'], where: { status: 'REWARDED' }, _count: { _all: true }, orderBy: { _count: { referrerId: 'desc' } }, take: 25 });
  const users = await prisma.user.findMany({ where: { id: { in: groups.map((g) => g.referrerId) }, isActive: true }, select: { id: true, name: true, department: true } });
  const by = new Map(users.map((u) => [u.id, u]));
  const top = groups.filter((g) => by.has(g.referrerId)).slice(0, 10).map((g, i) => ({ rank: i + 1, name: shortName(by.get(g.referrerId).name), department: by.get(g.referrerId).department || null, friends: g._count._all, isMe: g.referrerId === req.user.id }));
  res.json({ leaderboard: top });
});

module.exports = { me, claim, leaderboard };
