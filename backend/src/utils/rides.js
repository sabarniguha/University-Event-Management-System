// Ride share rules (pure helpers, no database).
const KINDS = ['OFFER', 'WANT'];
const clean = (v) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const firstName = (name) => clean(name).split(' ')[0] || 'Student';

// Why a post can not be made (null = fine). departAt is a Date.
function postProblem({ event, departAt, now = new Date() }) {
  if (!event || event.status !== 'PUBLISHED') return 'This event is not open.';
  if (new Date(event.endsAt) <= now) return 'This event has already ended.';
  if (!(departAt instanceof Date) || Number.isNaN(departAt.getTime())) return 'Pick a leaving time.';
  if (departAt <= now) return 'The leaving time must be in the future.';
  if (departAt > new Date(event.endsAt)) return 'The leaving time must be before the event ends.';
  return null;
}

const seatsTaken = (ride) => (ride.requests || []).filter((r) => r.status === 'ACCEPTED').length;

// Contact details are shared only between the two people who were matched.
const contact = (u) => (u ? { name: u.name, phone: u.phone || null, email: u.email } : null);

// One post as the signed-in student sees it.
function shape(ride, me, now = new Date()) {
  const mine = ride.userId === me;
  const taken = seatsTaken(ride);
  const myReq = (ride.requests || []).find((r) => r.userId === me) || null;
  const matched = myReq && myReq.status === 'ACCEPTED';
  const out = {
    id: ride.id, kind: ride.kind, fromPlace: ride.fromPlace, departAt: ride.departAt, seats: ride.seats, seatsLeft: Math.max(0, ride.seats - taken),
    note: ride.note || null, status: ride.status === 'OPEN' && new Date(ride.departAt) < now ? 'PAST' : ride.status,
    mine, poster: { name: mine ? ride.user?.name : firstName(ride.user?.name), department: ride.user?.department || null },
    myRequest: myReq ? { id: myReq.id, status: myReq.status } : null,
    contact: matched ? contact(ride.user) : null,
  };
  if (mine) {
    out.requests = (ride.requests || []).filter((r) => r.status !== 'CANCELLED').map((r) => ({
      id: r.id, status: r.status, message: r.message || null,
      user: { name: r.user?.name, department: r.user?.department || null },
      contact: r.status === 'ACCEPTED' ? contact(r.user) : null,
    }));
  }
  return out;
}

module.exports = { KINDS, clean, firstName, postProblem, seatsTaken, shape, contact };
