// Lost and found rules (pure, no database).
const KINDS = ['LOST', 'FOUND'];
const DAY = 24 * 3600 * 1000;
const clean = (v, max) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const firstName = (n) => clean(n, 60).split(' ')[0] || 'Someone';

// Posting opens the day before the event starts and closes 14 days after it ends.
function postWindow(event, now = new Date()) {
  if (event.status !== 'PUBLISHED') return 'This event is not open.';
  if (now < new Date(new Date(event.startsAt).getTime() - DAY)) return 'The board opens the day before the event.';
  if (now > new Date(new Date(event.endsAt).getTime() + 14 * DAY)) return 'The board for this event has closed.';
  return null;
}

function parseItem(body) {
  const b = body || {};
  if (!KINDS.includes(b.kind)) return { error: 'Say whether you lost or found something.' };
  const title = clean(b.title, 80);
  if (title.length < 3) return { error: 'Say what the item is, in a few words.' };
  return { data: { kind: b.kind, title, description: clean(b.description, 300) || null, place: clean(b.place, 100) || null } };
}

const shape = (i, me) => ({ id: i.id, kind: i.kind, title: i.title, description: i.description, place: i.place, status: i.status, createdAt: i.createdAt, mine: i.userId === me, by: i.userId === me ? 'You' : firstName(i.user && i.user.name) });

module.exports = { KINDS, clean, firstName, postWindow, parseItem, shape };
