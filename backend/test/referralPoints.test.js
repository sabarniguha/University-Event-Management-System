const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const stub = (p, exports) => { const f = require.resolve(p); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const prisma = {
  $queryRaw: async () => [{ userId: 1, n: 1, cats: 1 }],
  feedback: { groupBy: async () => [] },
  eventTeamMember: { groupBy: async () => [] },
  referral: {
    groupBy: async () => [{ referrerId: 1, _count: { _all: 2 } }],
    findMany: async () => [{ referredId: 3 }],
  },
};
stub(path.join(__dirname, '../src/utils/prismaClient'), prisma);
const { tally } = require('../src/controllers/rewardsController');
const { pointsOf } = require('../src/utils/rewards');

test('rewarded referrals add bonus points to inviter and friend', async () => {
  const all = await tally();
  assert.strictEqual(pointsOf(all.get(1)), 10 + 2 * 20);
  assert.strictEqual(pointsOf(all.get(3)), 10);
});

test('points without a bonus are unchanged', () => {
  assert.strictEqual(pointsOf({ attended: 1, feedback: 1, teams: 1 }), 18);
});
