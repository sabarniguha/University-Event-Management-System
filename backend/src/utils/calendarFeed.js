const crypto = require('crypto');
const { esc, fold } = require('./ics');

// A personal calendar link a student adds once to Google, Apple or Outlook calendar; their registered events then stay up to date.
// The link is "<userId>.<signature>". The signature uses the server secret and part of the account's password hash,
// so changing the password makes the old link stop working. Nothing is stored.
const secret = () => `${process.env.JWT_SECRET || 'dev-only-calendar-key'}:calendar-feed`;
const sign = (userId, passwordHash) => crypto.createHmac('sha256', secret()).update(`${userId}:${String(passwordHash).slice(-16)}`).digest('hex').slice(0, 32);

const makeToken = (user) => `${user.id}.${sign(user.id, user.passwordHash)}`;

// -> user id when the token is well formed (the signature is checked against the stored hash by verifyToken)
function parseToken(token) {
  const m = /^(\d{1,9})\.([a-f0-9]{32})$/.exec(String(token || ''));
  return m ? { userId: Number(m[1]), sig: m[2] } : null;
}

function verifyToken(parsed, user) {
  if (!parsed || !user) return false;
  const want = Buffer.from(sign(user.id, user.passwordHash));
  const got = Buffer.from(parsed.sig);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

const stamp = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

function feedIcs(events, baseUrl) {
  const head = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//UniEvents//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:UniEvents: my events', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H'];
  const body = events.flatMap((e) => [
    'BEGIN:VEVENT',
    `UID:event-${e.id}@unievents`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(e.startsAt)}`,
    `DTEND:${stamp(e.endsAt)}`,
    `SUMMARY:${esc(e.title)}`,
    `LOCATION:${esc(e.mode === 'ONLINE' ? 'Online' : e.venue)}`,
    `DESCRIPTION:${esc(`You are registered. Show your QR ticket at the entrance.\n${baseUrl}/events/${e.id}`)}`,
    `URL:${baseUrl}/events/${e.id}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${e.title} starts in 1 hour`)}`, 'TRIGGER:-PT1H', 'END:VALARM',
    'END:VEVENT',
  ]);
  return `${[...head, ...body, 'END:VCALENDAR'].map(fold).join('\r\n')}\r\n`;
}

module.exports = { makeToken, parseToken, verifyToken, feedIcs };
