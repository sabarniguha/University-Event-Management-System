// Equipment booking rules (pure, no database).
const clean = (v, max) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function parseItem(body) {
  const b = body || {};
  const name = clean(b.name, 60);
  if (name.length < 2) return { error: 'Give the item a name.' };
  const total = Number(b.total);
  if (!Number.isInteger(total) || total < 1 || total > 10000) return { error: 'How many do you own? Enter a whole number from 1 to 10000.' };
  return { data: { name, description: clean(b.description, 200) || null, total } };
}

// How many are free for a slot: what you own, minus approved bookings of other events that overlap it.
const freeCount = (total, approvedOverlapQty) => Math.max(0, total - approvedOverlapQty);

// Why a request can not be made (null = fine).
function requestProblem({ equipment, qty, event, now = new Date() }) {
  if (!equipment || !equipment.active) return 'That item is not available to book.';
  if (!Number.isInteger(qty) || qty < 1) return 'Ask for at least 1.';
  if (qty > equipment.total) return `The campus only owns ${equipment.total}.`;
  if (['CANCELLED', 'REJECTED'].includes(event.status)) return 'This event is cancelled.';
  if (new Date(event.endsAt) <= now) return 'This event has already ended.';
  return null;
}

module.exports = { clean, parseItem, freeCount, requestProblem };
