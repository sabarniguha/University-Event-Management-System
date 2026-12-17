// Organiser health check: looks at an event draft and lists what is wrong or missing, with one-tap fixes where one is obvious.
// Pure: no database. Dates arrive as Date objects (or null). `ctx` carries things only the server knows.
const HOUR = 3600000;
const text = (v) => String(v || '').trim();
const has = (v) => text(v).length > 0;
const count = (v) => (Array.isArray(v) ? v.length : 0);

// Local clock hour of a UTC date for a viewer whose getTimezoneOffset() is `offsetMin`.
const localHour = (d, offsetMin) => new Date(d.getTime() - offsetMin * 60000).getUTCHours();

// level: 'error' blocks nothing but will confuse students or break the event; 'warn' is a real risk; 'tip' makes it better.
function check(d, ctx = {}) {
  const now = ctx.now || new Date();
  const issues = [];
  const add = (level, code, message, fix) => issues.push({ level, code, message, ...(fix ? { fix } : {}) });
  const start = d.startsAt instanceof Date && !Number.isNaN(d.startsAt.getTime()) ? d.startsAt : null;
  const end = d.endsAt instanceof Date && !Number.isNaN(d.endsAt.getTime()) ? d.endsAt : null;
  const deadline = d.registrationDeadline instanceof Date && !Number.isNaN(d.registrationDeadline.getTime()) ? d.registrationDeadline : null;
  const fee = Number(d.fee) || 0;
  const capacity = Number(d.capacity) || 0;
  const online = d.mode === 'ONLINE' || d.mode === 'HYBRID';

  // Time
  if (!start || !end) add('error', 'dates-missing', 'Pick a start and an end time.');
  if (start && end && end <= start) add('error', 'end-before-start', 'The event ends before (or when) it starts.', { label: 'End 2 hours after the start', set: { endsAt: new Date(start.getTime() + 2 * HOUR).toISOString() }, dates: ['endsAt'] });
  if (start && start <= now && !d.id) add('error', 'start-in-past', 'The start time has already passed.');
  if (start && end && end > start && end - start > 7 * 24 * HOUR) add('tip', 'very-long', 'This event runs for more than a week. If it is really several sessions, consider one event per session.');
  if (start && end && end > start && ctx.tzOffsetMin !== undefined) {
    const h = localHour(start, ctx.tzOffsetMin);
    if (h < 6 || h >= 22) add('tip', 'odd-hour', 'The start time is very early or very late in the day. Check that this is intended.');
  }

  // Registration window
  if (deadline && start && deadline > start) add('error', 'deadline-after-start', 'Registration closes after the event has started.', { label: 'Close registration 1 hour before the start', set: { registrationDeadline: new Date(start.getTime() - HOUR).toISOString() }, dates: ['registrationDeadline'] });
  else if (deadline && deadline <= now && !d.id) add('warn', 'deadline-past', 'The registration deadline has already passed, so nobody can register.');
  else if (!deadline && start && !has(d.registrationUrl)) add('tip', 'no-deadline', 'No registration deadline: students can register right up to the end. Setting one helps you plan.', { label: 'Close registration 1 hour before the start', set: { registrationDeadline: new Date(start.getTime() - HOUR).toISOString() }, dates: ['registrationDeadline'] });
  if (has(d.registrationUrl) && !deadline) add('error', 'external-needs-deadline', 'An outside sign-up link needs a registration deadline.');

  // Place
  if (!has(d.venue)) add('error', 'no-venue', 'Add a venue.');
  if (online && !has(d.onlineUrl)) add('warn', 'no-online-link', 'This is an online or hybrid event but there is no meeting link yet. Add it before the event so students can join.');
  if ((ctx.clashes || []).length > 0) add('warn', 'venue-clash', `The venue may already be booked: "${ctx.clashes[0].title}" overlaps this time${ctx.clashes.length > 1 ? ` (and ${ctx.clashes.length - 1} more)` : ''}.`);

  // Seats
  if (capacity < 1) add('error', 'no-capacity', 'Capacity must be at least 1.');
  else if (capacity === 1) add('tip', 'capacity-one', 'Capacity is 1. Is that right?');
  else if (capacity > 5000) add('tip', 'capacity-huge', 'Capacity is very large. Make sure the venue can really hold that many people.');
  const teamMin = Number(d.teamMin) || 1; const teamMax = Number(d.teamMax) || 1;
  if (teamMin > teamMax) add('error', 'team-size', 'The smallest team size is bigger than the largest.', { label: 'Set the largest equal to the smallest', set: { teamMax: teamMin } });

  // Money
  if (fee > 0) {
    if (!ctx.paymentsOn) add('warn', 'payments-off', 'This event has a fee, but online payments are not set up on this site, so fees will have to be collected in person.');
    const noRefund = (d.refundCutoffHours === null || d.refundCutoffHours === undefined || d.refundCutoffHours === '') && !d.allowRefundRequests;
    if (noRefund) add('warn', 'no-refund-rule', 'Paid event with no refund rule. Students who cannot come will have no way to get their money back.', { label: 'Let students ask for a refund', set: { allowRefundRequests: true } });
    if (!has(d.terms)) add('tip', 'no-terms-paid', 'Paid events should say what the fee covers and the cancellation terms.');
    const eb = Number(d.earlyBirdFee) || 0;
    if (eb > 0 && eb >= fee) add('warn', 'early-bird-not-cheaper', 'The early-bird price is not lower than the normal fee.');
    if (eb > 0 && d.earlyBirdUntil instanceof Date && start && d.earlyBirdUntil > start) add('warn', 'early-bird-late', 'The early-bird offer ends after the event starts.');
  }

  // What students need to decide to come
  if (text(d.description).length < 80) add('tip', 'short-description', 'The description is short. Say what happens, who it is for and why to come.');
  if (!has(d.contactEmail) && !has(d.contactPhone)) add('warn', 'no-contact', 'No contact email or phone: students cannot ask you anything.', ctx.userEmail ? { label: `Use ${ctx.userEmail}`, set: { contactEmail: ctx.userEmail } } : undefined);
  if (!has(d.requirements)) add('tip', 'no-requirements', 'Say what to bring (ID card, laptop...). It cuts last-minute questions.');
  if (count(d.agenda) === 0) add('tip', 'no-agenda', 'Add a simple agenda so students know the plan for the day.');
  if (count(d.faqs) === 0) add('tip', 'no-faqs', 'Add a few FAQs (food, parking, certificates...).');
  if (!has(d.bannerUrl)) add('tip', 'no-banner', 'Add a banner picture. Events with a picture get noticed more.');
  if (!has(d.eligibility) && !has(d.department)) add('tip', 'no-eligibility', 'Say who can join (any year or department, or only some).');

  const rank = { error: 0, warn: 1, tip: 2 };
  issues.sort((a, b) => rank[a.level] - rank[b.level]);
  const errors = issues.filter((i) => i.level === 'error').length;
  const warns = issues.filter((i) => i.level === 'warn').length;
  const tips = issues.filter((i) => i.level === 'tip').length;
  return { issues, errors, warns, tips, ready: errors === 0, score: Math.max(0, 100 - errors * 25 - warns * 8 - tips * 2) };
}

module.exports = { check, localHour };
