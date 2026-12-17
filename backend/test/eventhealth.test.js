const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
stub('utils/prismaClient.js', { user: { findUnique: async () => ({ email: 'org@u.edu' }) }, event: { findMany: async () => [] } });
stub('utils/razorpay.js', { enabled: () => false });
const H = require(R('utils/eventHealth.js'));
const C = require(R('controllers/eventHealthController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));

const now = new Date('2026-12-17T10:00:00Z');
const day = 86400000;
const good = { title: 'Hack', description: 'x'.repeat(120), venue: 'Hall', mode: 'OFFLINE', startsAt: new Date(now.getTime() + 7 * day), endsAt: new Date(now.getTime() + 7 * day + 4 * 3600000), registrationDeadline: new Date(now.getTime() + 6 * day), capacity: 100, fee: 0, contactEmail: 'a@u.edu', requirements: 'ID', eligibility: 'All', bannerUrl: 'https://x/y.png', agenda: [{ title: 'a' }], faqs: [{ question: 'q', answer: 'a' }], teamMin: 1, teamMax: 1 };
const codes = (r) => r.issues.map((i) => i.code);

test('a complete draft is ready with a perfect score', () => {
  const r = H.check(good, { now, paymentsOn: true });
  assert.deepStrictEqual(r.issues, []);
  assert.strictEqual(r.ready, true);
  assert.strictEqual(r.score, 100);
});

test('end before start is an error with a fix that is 2 hours after the start', () => {
  const r = H.check({ ...good, endsAt: new Date(good.startsAt.getTime() - 1000) }, { now });
  const i = r.issues.find((x) => x.code === 'end-before-start');
  assert.strictEqual(i.level, 'error');
  assert.strictEqual(new Date(i.fix.set.endsAt).getTime(), good.startsAt.getTime() + 2 * 3600000);
  assert.strictEqual(r.ready, false);
});

test('deadline after the start is an error and can be fixed', () => {
  const r = H.check({ ...good, registrationDeadline: new Date(good.startsAt.getTime() + 1000) }, { now });
  assert.ok(codes(r).includes('deadline-after-start'));
});

test('a paid event with no refund rule is flagged and the fix turns refund requests on', () => {
  const r = H.check({ ...good, fee: 200, allowRefundRequests: false, refundCutoffHours: null }, { now, paymentsOn: false });
  const i = r.issues.find((x) => x.code === 'no-refund-rule');
  assert.strictEqual(i.fix.set.allowRefundRequests, true);
  assert.ok(codes(r).includes('payments-off'));
  assert.ok(!codes(H.check({ ...good, fee: 200, allowRefundRequests: true, terms: 't' }, { now, paymentsOn: true })).includes('no-refund-rule'));
});

test('online events need a link, outside sign-up needs a deadline, no contact is flagged with a fix', () => {
  const r = H.check({ ...good, mode: 'ONLINE', onlineUrl: '', registrationUrl: 'https://f', registrationDeadline: null, contactEmail: '' }, { now, userEmail: 'org@u.edu' });
  assert.ok(codes(r).includes('no-online-link'));
  assert.ok(codes(r).includes('external-needs-deadline'));
  assert.strictEqual(r.issues.find((x) => x.code === 'no-contact').fix.set.contactEmail, 'org@u.edu');
});

test('early bird, team size and venue clash checks', () => {
  const r = H.check({ ...good, fee: 100, allowRefundRequests: true, terms: 't', earlyBirdFee: 150, teamMin: 5, teamMax: 2 }, { now, paymentsOn: true, clashes: [{ title: 'Quiz' }] });
  assert.ok(codes(r).includes('early-bird-not-cheaper'));
  assert.ok(codes(r).includes('team-size'));
  assert.ok(codes(r).includes('venue-clash'));
});

test('errors sort before warnings before tips, and the score drops', () => {
  const r = H.check({ ...good, venue: '', description: 'short', bannerUrl: '', mode: 'ONLINE', onlineUrl: '' }, { now });
  const levels = r.issues.map((i) => i.level);
  assert.deepStrictEqual(levels, [...levels].sort((a, b) => ({ error: 0, warn: 1, tip: 2 }[a] - { error: 0, warn: 1, tip: 2 }[b])));
  assert.ok(r.score < 100);
});

test('odd start hours are noticed using the organiser\'s time zone', () => {
  const start = new Date('2026-12-24T22:00:00Z'); // 03:30 in India (offset -330)
  const r = H.check({ ...good, startsAt: start, endsAt: new Date(start.getTime() + 3600000), registrationDeadline: null, registrationUrl: '' }, { now, tzOffsetMin: -330 });
  assert.ok(codes(r).includes('odd-hour'));
});

test('the endpoint accepts a form draft with ISO strings and empty values', async () => {
  const r = await call(C.run, { user: { id: 1 }, body: { ...good, startsAt: good.startsAt.toISOString(), endsAt: good.endsAt.toISOString(), registrationDeadline: '', earlyBirdFee: '', refundCutoffHours: '', tzOffsetMin: -330 } });
  assert.strictEqual(typeof r.score, 'number');
  assert.ok(Array.isArray(r.issues));
});
