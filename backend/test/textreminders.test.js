const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const now = new Date('2026-12-05T10:00:00Z');
let logged = []; const written = [];
stub('utils/prismaClient.js', {
  event: { findMany: async () => [{ id: 1, title: 'Fest', startsAt: new Date('2026-12-05T11:00:00Z'), venue: 'Hall A', mode: 'OFFLINE' }] },
  registration: { findMany: async () => [
    { userId: 1, user: { phone: '98300 12345', notificationPrefs: { sms: true } } },
    { userId: 2, user: { phone: '98300 12346', notificationPrefs: { whatsapp: true, sms: true } } },
    { userId: 3, user: { phone: 'abc', notificationPrefs: { sms: true } } },
    { userId: 4, user: { phone: '98300 12347', notificationPrefs: null } },
  ] },
  messageLog: { findMany: async () => logged, createMany: async (a) => { written.push(...a.data); } },
});
const M = require(R('utils/messaging.js'));
const sent = [];
M.sendSms = async (to, body) => { sent.push(['sms', to, body]); return true; };
M.sendWhatsapp = async (to) => { sent.push(['wa', to]); return true; };
const realConfigured = M.configured;
const { sendTextReminders } = require(R('utils/textReminders.js'));

test('phone numbers are normalised and junk is rejected', () => {
  assert.strictEqual(M.normalizePhone('98300 12345'), '+919830012345');
  assert.strictEqual(M.normalizePhone('+91 98300-12345'), '+919830012345');
  assert.strictEqual(M.normalizePhone('919830012345'), '+919830012345');
  assert.strictEqual(M.normalizePhone('09830012345'), '+919830012345');
  assert.strictEqual(M.normalizePhone('+1 415 555 0100'), '+14155550100');
  assert.strictEqual(M.normalizePhone('abc'), null);
  assert.strictEqual(M.normalizePhone('12345'), null);
});

test('does nothing when no provider is set up', async () => {
  M.configured = () => ({ sms: false, whatsapp: false });
  assert.deepStrictEqual(await sendTextReminders(now), { sent: 0 });
  assert.strictEqual(sent.length, 0);
});

test('texts only opted-in students with a valid phone, once per channel', async () => {
  M.configured = () => ({ sms: true, whatsapp: true });
  const r = await sendTextReminders(now);
  assert.deepStrictEqual(sent.map((s) => [s[0], s[1]]), [['sms', '+919830012345'], ['sms', '+919830012346'], ['wa', '+919830012346']]);
  assert.match(sent[0][2], /starts at 4:30 pm at Hall A/i);
  assert.strictEqual(r.sent, 3);
  assert.strictEqual(written.length, 3);
  sent.length = 0; logged = [{ userId: 1, channel: 'sms' }, { userId: 2, channel: 'sms' }];
  await sendTextReminders(now);
  assert.deepStrictEqual(sent.map((s) => s[0]), ['wa']);
  M.configured = realConfigured;
});
