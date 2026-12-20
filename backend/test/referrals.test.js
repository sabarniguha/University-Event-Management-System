const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const Ref = require(R('utils/referrals.js'));

test('codes round-trip and a tampered code is rejected', () => {
  const code = Ref.makeCode(12345);
  assert.strictEqual(Ref.parseCode(code), 12345);
  assert.strictEqual(Ref.parseCode(code.toUpperCase()), 12345);
  assert.strictEqual(Ref.parseCode(`${Number(99999).toString(36)}-${code.split('-')[1]}`), null); // right signature, wrong id
  for (const bad of ['', 'abc', '1-zzzzzz', '1-000000', null, '../../etc']) assert.strictEqual(Ref.parseCode(bad), null, String(bad));
});

test('claimProblem covers self, inactive, repeat and late claims', () => {
  const referrer = { id: 1, role: 'STUDENT', isActive: true };
  const me = { id: 2, createdAt: new Date() };
  assert.strictEqual(Ref.claimProblem({ referrer, me }), null);
  assert.ok(Ref.claimProblem({ referrer: { ...referrer, id: 2 }, me }));
  assert.ok(Ref.claimProblem({ referrer: { ...referrer, isActive: false }, me }));
  assert.ok(Ref.claimProblem({ referrer: { ...referrer, role: 'ADMIN' }, me }));
  assert.ok(Ref.claimProblem({ referrer, me, existing: { id: 1 } }));
  assert.ok(Ref.claimProblem({ referrer, me: { id: 2, createdAt: new Date(Date.now() - 30 * 86400000) } }));
  assert.ok(Ref.claimProblem({ referrer: null, me }));
});

test('bonus points add up', () => {
  assert.strictEqual(Ref.bonusPoints({ rewardedFriends: 2, wasRewarded: true }), 50);
  assert.strictEqual(Ref.bonusPoints({ rewardedFriends: 0, wasRewarded: false }), 0);
});

let users, refs, notified;
const reset = () => {
  users = { 1: { id: 1, name: 'Ann Roy', role: 'STUDENT', isActive: true, createdAt: new Date(Date.now() - 90 * 86400000) }, 2: { id: 2, name: 'Bea Das', role: 'STUDENT', isActive: true, createdAt: new Date() }, 3: { id: 3, name: 'Old Timer', role: 'STUDENT', isActive: true, createdAt: new Date(Date.now() - 60 * 86400000) } };
  refs = []; notified = [];
};
reset();
stub('utils/prismaClient.js', {
  user: { findUnique: async (a) => users[a.where.id] || null, findMany: async (a) => Object.values(users).filter((u) => a.where.id.in.includes(u.id)) },
  referral: {
    findMany: async (a) => refs.filter((r) => (!a.where || a.where.referrerId === undefined || r.referrerId === a.where.referrerId) && (!a.where || !a.where.status || r.status === a.where.status)).map((r) => ({ ...r, referred: users[r.referredId], referrer: users[r.referrerId] })),
    findUnique: async (a) => { const r = refs.find((x) => x.referredId === a.where.referredId); return r ? { ...r, referrer: users[r.referrerId] } : null; },
    create: async (a) => { refs.push({ id: refs.length + 1, status: 'JOINED', createdAt: new Date(), ...a.data }); return {}; },
    updateMany: async (a) => { const hit = refs.filter((r) => r.id === a.where.id && r.status === a.where.status); hit.forEach((r) => Object.assign(r, a.data)); return { count: hit.length }; },
    groupBy: async () => { const m = {}; refs.filter((r) => r.status === 'REWARDED').forEach((r) => { m[r.referrerId] = (m[r.referrerId] || 0) + 1; }); return Object.entries(m).map(([k, v]) => ({ referrerId: Number(k), _count: { _all: v } })); },
  },
});
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }), notifyAdmins: async () => {} });
const C = require(R('controllers/referralController.js'));
const Job = require(R('utils/referralJob.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const code = (e) => e.status || e.statusCode;

test('a new student claims an invite once; self, old accounts and bad codes are refused', async () => {
  reset();
  const c1 = Ref.makeCode(1);
  await assert.rejects(call(C.claim, { user: { id: 2 }, body: { code: 'nonsense-code' } }), (e) => code(e) === 400);
  await assert.rejects(call(C.claim, { user: { id: 1 }, body: { code: c1 } }), (e) => code(e) === 409);
  await assert.rejects(call(C.claim, { user: { id: 3 }, body: { code: c1 } }), (e) => code(e) === 409);
  const r = await call(C.claim, { user: { id: 2 }, body: { code: c1 } });
  assert.strictEqual(r.referrer, 'Ann R.');
  await assert.rejects(call(C.claim, { user: { id: 2 }, body: { code: c1 } }), (e) => code(e) === 409);
});

test('the reward job rewards both students once the friend has attended, and only once', async () => {
  reset();
  await call(C.claim, { user: { id: 2 }, body: { code: Ref.makeCode(1) } });
  let r = await call(C.me, { user: { id: 1 } });
  assert.strictEqual(r.stats.joined, 1); assert.strictEqual(r.stats.bonusPoints, 0);
  refs[0].status = 'JOINED';
  // simulate the job's database filter by marking the referral as due
  const prisma = require(R('utils/prismaClient.js'));
  const orig = prisma.referral.findMany; prisma.referral.findMany = async () => refs.filter((x) => x.status === 'JOINED').map((x) => ({ ...x, referred: users[x.referredId], referrer: users[x.referrerId] }));
  const first = await Job.rewardReferrals();
  const second = await Job.rewardReferrals();
  prisma.referral.findMany = orig;
  assert.strictEqual(first.rewarded, 1); assert.strictEqual(second.rewarded, 0);
  assert.deepStrictEqual(notified.map((n) => n.ids[0]).sort(), [1, 2]);
  r = await call(C.me, { user: { id: 1 } });
  assert.strictEqual(r.stats.bonusPoints, 20);
  assert.strictEqual(r.friends[0].name, 'Bea D.');
  const friend = await call(C.me, { user: { id: 2 } });
  assert.strictEqual(friend.stats.bonusPoints, 10);
  assert.strictEqual(friend.invitedBy.rewarded, true);
  const lb = await call(C.leaderboard, { user: { id: 1 } });
  assert.deepStrictEqual(lb.leaderboard.map((x) => [x.name, x.friends, x.isMe]), [['Ann R.', 1, true]]);
});
