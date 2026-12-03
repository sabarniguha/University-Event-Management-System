const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const { buildDigest } = require(R('utils/digest.js'));

const events = [
  { id: 1, title: 'Hack Night', category: 'Tech', startsAt: new Date('2026-12-08T13:00:00Z'), venue: 'Lab 2', mode: 'OFFLINE' },
  { id: 2, title: 'Open Mic', category: 'Cultural', startsAt: new Date('2026-12-09T12:00:00Z'), venue: null, mode: 'ONLINE' },
];

test('digest separates my events from the rest and names the next one up', () => {
  const d = buildDigest({ events, mineIds: new Set([2]), name: 'Asha' });
  assert.match(d.message, /1 event you registered for, and 1 more on campus/);
  assert.match(d.message, /Next up: Open Mic/);
  assert.match(d.text, /YOUR EVENTS\n- Open Mic \(Cultural\).*online/);
  assert.match(d.text, /ALSO HAPPENING\n- Hack Night \(Tech\).*Lab 2/);
});

test('digest handles nothing registered and an empty week', () => {
  assert.match(buildDigest({ events, mineIds: new Set(), name: 'A' }).message, /2 events on campus this week\. Nothing registered yet/);
  assert.match(buildDigest({ events: [], mineIds: new Set(), name: 'A' }).message, /No events are scheduled/);
});

test('job waits for Monday 8 am India time, sends once per person, and only to people who opted in', async () => {
  const sent = []; const had = []; let usersWhere = null;
  stub('utils/prismaClient.js', {
    event: { findMany: async () => events },
    user: { findMany: async (a) => { usersWhere = a.where; return [{ id: 1, name: 'Asha' }, { id: 2, name: 'Raj' }]; } },
    notification: { findMany: async () => had },
    registration: { findMany: async () => [{ userId: 1, eventId: 1 }] },
  });
  stub('utils/notify.js', { notify: async (p, ids, n) => { sent.push([ids[0], n.refKey]); } });
  stub('utils/emailUsers.js', { emailUsers: () => {} });
  const { sendWeeklyDigests } = require(R('utils/weeklyDigest.js'));
  // Monday 2026-12-07 02:00 UTC = 07:30 IST: too early
  assert.deepStrictEqual(await sendWeeklyDigests(new Date('2026-12-07T02:00:00Z')), { sent: 0 });
  // 03:00 UTC = 08:30 IST
  assert.deepStrictEqual(await sendWeeklyDigests(new Date('2026-12-07T03:00:00Z')), { sent: 2 });
  assert.deepStrictEqual(usersWhere.notificationPrefs, { path: ['digest'], equals: true });
  assert.ok(sent.every((s) => s[1] === 'digest:2026-12-06'));
  sent.length = 0; had.push({ userId: 1 });
  assert.deepStrictEqual(await sendWeeklyDigests(new Date('2026-12-08T03:00:00Z')), { sent: 1 });
});
