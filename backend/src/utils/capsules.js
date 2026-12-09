const IST_MS = 5.5 * 3600 * 1000;
const clean = (s) => String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim();

// Delivery moment: 10 am India time, 30 days after the event ends.
function deliverAtFor(endsAt) {
  const ist = new Date(new Date(endsAt).getTime() + 30 * 86400000 + IST_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), 10, 0, 0) - IST_MS);
}

// A capsule can be written (or changed) by a student who holds a seat, before the event ends, until it has been delivered.
function canWrite(registration, event, now = new Date()) {
  return Boolean(registration && registration.status === 'REGISTERED' && event && event.status === 'PUBLISHED' && new Date(event.endsAt) > now);
}

// Sealed capsules never show their text, even to their author: that is the point.
function view(c) {
  const delivered = Boolean(c.deliveredAt);
  return {
    id: c.id, event: c.event ? { id: c.event.id, title: c.event.title } : null,
    deliverAt: c.deliverAt, delivered, createdAt: c.createdAt,
    message: delivered ? c.message : null,
  };
}

module.exports = { clean, deliverAtFor, canWrite, view };
