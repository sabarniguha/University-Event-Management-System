const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
process.env.JWT_SECRET = 'test-secret';
const F = require(R('utils/calendarFeed.js'));

const user = { id: 7, passwordHash: '$2b$10$abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMN', isActive: true };

test('a link verifies for its owner, and stops working after a password change or on tampering', () => {
  const t = F.makeToken(user);
  assert.ok(F.verifyToken(F.parseToken(t), user));
  assert.ok(!F.verifyToken(F.parseToken(t), { ...user, passwordHash: '$2b$10$completelydifferenthashvalueXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX' }));
  assert.ok(!F.verifyToken(F.parseToken(t), { ...user, id: 8 }));
  assert.strictEqual(F.parseToken('7.nothex'), null);
  assert.strictEqual(F.parseToken('../etc'), null);
});

test('the feed lists events with a reminder alarm and escapes text', () => {
  const ics = F.feedIcs([{ id: 3, title: 'Tech; Fest, 2026', startsAt: new Date('2026-12-10T10:00:00Z'), endsAt: new Date('2026-12-10T12:00:00Z'), venue: 'Hall A', mode: 'OFFLINE' }], 'https://x.test');
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /UID:event-3@unievents/);
  assert.match(ics, /DTSTART:20261210T100000Z/);
  assert.match(ics, /SUMMARY:Tech; Fest\\, 2026/);
  assert.match(ics, /TRIGGER:-PT1H/);
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
});

test('endpoint serves the feed only for a valid link of an active account', async () => {
  let u = user;
  stub('utils/prismaClient.js', {
    user: { findUnique: async () => u },
    registration: { findMany: async () => [{ event: { id: 3, title: 'Fest', startsAt: new Date(), endsAt: new Date(), venue: 'Hall', mode: 'OFFLINE' } }] },
  });
  stub('utils/mailer.js', { appUrl: () => 'https://x.test' });
  const C = require(R('controllers/calendarFeedController.js'));
  const run = (token) => new Promise((resolve, reject) => { const h = {}; C.feed({ params: { token } }, { setHeader: (k, v) => { h[k] = v; }, send: (b) => resolve({ h, b }) }, reject); });
  const ok = await run(`${F.makeToken(user)}.ics`);
  assert.match(ok.h['Content-Type'], /text\/calendar/);
  assert.match(ok.b, /SUMMARY:Fest/);
  await assert.rejects(run('7.' + 'a'.repeat(32)), (e) => (e.status || e.statusCode) === 404);
  u = { ...user, isActive: false };
  await assert.rejects(run(F.makeToken(user)), (e) => (e.status || e.statusCode) === 404);
});
