// Kudos rules (pure helpers).
const MAX_PER_EVENT = 5;
const clean = (v, max) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function parseMessage(v) {
  const message = clean(v, 140);
  return message.length < 3 ? { error: 'Write a short thank-you (at least 3 characters).' } : { message };
}

// Why this kudos can not be sent (null = fine).
function problem({ event, now = new Date(), fromId, toId, iAttended, targetIsOrganiser, targetAttended, sentSoFar, already }) {
  if (!event || event.status !== 'PUBLISHED') return 'Kudos are only for published events.';
  if (new Date(event.startsAt) > now) return 'Kudos open once the event has started.';
  if (fromId === toId) return 'You can not thank yourself.';
  if (!iAttended) return 'Only people who were checked in at the event can send kudos.';
  if (!targetIsOrganiser && !targetAttended) return 'You can only thank the organiser or someone who attended.';
  if (already) return 'You have already thanked this person for this event.';
  if (sentSoFar >= MAX_PER_EVENT) return `You can send up to ${MAX_PER_EVENT} kudos per event.`;
  return null;
}

module.exports = { MAX_PER_EVENT, parseMessage, problem };
