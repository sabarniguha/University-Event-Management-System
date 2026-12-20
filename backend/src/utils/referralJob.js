const prisma = require('./prismaClient');
const { notify } = require('./notify');
const { BONUS } = require('./referrals');

let running = false;

// A referral is rewarded once the invited friend has actually attended an event (marked PRESENT).
async function rewardReferrals() {
  if (running) return { rewarded: 0 };
  running = true;
  let rewarded = 0;
  try {
    const due = await prisma.referral.findMany({
      where: { status: 'JOINED', referred: { registrations: { some: { attendance: { status: 'PRESENT' } } } } },
      include: { referred: { select: { name: true } }, referrer: { select: { name: true } } }, take: 200,
    });
    for (const r of due) {
      // eslint-disable-next-line no-await-in-loop
      const claimed = await prisma.referral.updateMany({ where: { id: r.id, status: 'JOINED' }, data: { status: 'REWARDED', rewardedAt: new Date() } });
      if (claimed.count === 0) continue;
      // eslint-disable-next-line no-await-in-loop
      await notify(prisma, [r.referrerId], { title: 'Referral bonus', message: `${r.referred.name.split(' ')[0]} attended their first event, so you earned ${BONUS.referrer} bonus points.`, link: '/student/referrals', type: 'GENERAL', refKey: `referral:${r.id}:referrer` });
      // eslint-disable-next-line no-await-in-loop
      await notify(prisma, [r.referredId], { title: 'Welcome bonus', message: `You earned ${BONUS.friend} bonus points for joining through ${r.referrer.name.split(' ')[0]}'s invite.`, link: '/student/referrals', type: 'GENERAL', refKey: `referral:${r.id}:friend` });
      rewarded += 1;
    }
  } finally {
    running = false;
  }
  return { rewarded };
}

let timer = null;
function startReferralJob() {
  if (timer) return;
  const run = () => rewardReferrals().catch((e) => console.error('[referrals] failed:', e.message));
  setTimeout(run, 240 * 1000);
  timer = setInterval(run, 30 * 60 * 1000);
  timer.unref();
}

module.exports = { rewardReferrals, startReferralJob };
