const crypto = require('crypto');

// Referral rules (pure helpers). A student's code is "<id in base 36>-<6 signature characters>": nothing is stored for it.
const BONUS = { referrer: 20, friend: 10 };
const CLAIM_DAYS = 14;
const secret = () => `${process.env.JWT_SECRET || 'dev-only-referral-key'}:referral`;
const sig = (id) => crypto.createHmac('sha256', secret()).update(String(id)).digest('hex').slice(0, 6);

const makeCode = (userId) => `${Number(userId).toString(36)}-${sig(userId)}`;

// -> the referrer's user id, or null when the code is not genuine.
function parseCode(code) {
  const m = /^([0-9a-z]{1,8})-([0-9a-f]{6})$/.exec(String(code || '').trim().toLowerCase());
  if (!m) return null;
  const id = parseInt(m[1], 36);
  if (!Number.isInteger(id) || id < 1) return null;
  const want = Buffer.from(sig(id)); const got = Buffer.from(m[2]);
  return want.length === got.length && crypto.timingSafeEqual(want, got) ? id : null;
}

// Why this student can not use this invite (null = fine). `existing` is a referral already recorded for them.
function claimProblem({ referrer, me, existing, now = new Date() }) {
  if (!referrer || referrer.role !== 'STUDENT' || !referrer.isActive) return 'That invite link is not valid.';
  if (referrer.id === me.id) return 'You can not use your own invite link.';
  if (existing) return 'You have already used an invite link.';
  if (now - new Date(me.createdAt) > CLAIM_DAYS * 24 * 3600 * 1000) return `Invite links only work in the first ${CLAIM_DAYS} days after signing up.`;
  return null;
}

const bonusPoints = ({ rewardedFriends, wasRewarded }) => rewardedFriends * BONUS.referrer + (wasRewarded ? BONUS.friend : 0);

module.exports = { BONUS, CLAIM_DAYS, makeCode, parseCode, claimProblem, bonusPoints };
