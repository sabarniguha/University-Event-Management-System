// Seat transfer rules (pure helpers, no database).
const sameDept = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

// Why this seat can not be offered at all (null = it can).
function seatProblem(reg, event, now = new Date()) {
  if (!reg || reg.status !== 'REGISTERED') return 'Only a confirmed seat can be handed over.';
  if (!event || event.status !== 'PUBLISHED') return 'This event is not open any more.';
  if (new Date(event.startsAt) <= now) return 'The event has already started, so the seat can not be handed over.';
  if ((event.teamMax || 1) > 1) return 'This is a team event. Ask your team leader to change the team instead.';
  if (event.requiresRegistrationApproval) return 'The organiser approves each person for this event, so seats can not be handed over.';
  return null;
}

// Why this person can not receive the seat (null = they can). `existing` is their registration for the event, if any.
function receiverProblem(to, event, existing, fromUserId) {
  if (!to || !to.isActive || to.role !== 'STUDENT') return 'No active student account was found for that email.';
  if (to.id === fromUserId) return 'You can not hand a seat to yourself.';
  if (event.department && !sameDept(event.department, to.department)) return `This event is open to ${event.department} students only, and your friend's profile says a different department.`;
  if (existing && ['REGISTERED', 'WAITLISTED', 'PENDING', 'AWAITING_PAYMENT'].includes(existing.status)) return 'That student is already registered for this event.';
  if (existing && existing.status === 'REJECTED') return 'The organiser declined that student for this event.';
  return null;
}

const person = (u) => (u ? { name: u.name, email: u.email } : null);

// One transfer as the screen shows it. `me` is the signed-in user's id.
const shape = (t, me, now = new Date()) => {
  const expired = t.status === 'PENDING' && t.event && new Date(t.event.startsAt) <= now;
  return {
    id: t.id,
    status: expired ? 'EXPIRED' : t.status,
    direction: t.fromUserId === me ? 'OUT' : 'IN',
    note: t.note || null,
    createdAt: t.createdAt,
    respondedAt: t.respondedAt,
    event: t.event ? { id: t.event.id, title: t.event.title, startsAt: t.event.startsAt, venue: t.event.venue, fee: t.event.fee } : null,
    from: t.fromUserId === me ? null : person(t.from),
    to: t.fromUserId === me ? person(t.to) : null,
  };
};

module.exports = { seatProblem, receiverProblem, shape, sameDept };
