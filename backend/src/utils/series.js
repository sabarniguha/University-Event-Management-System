// Dates for a repeating event. Pure helpers.
const FREQUENCIES = { WEEKLY: 'every week', BIWEEKLY: 'every two weeks', MONTHLY: 'every month' };
const MAX_OCCURRENCES = 26;
const DAY = 24 * 60 * 60 * 1000;
const IST = 5.5 * 60 * 60 * 1000; // monthly repeats keep the same day and clock time in India

function addMonthsIst(date, months) {
  const local = new Date(date.getTime() + IST);
  const day = local.getUTCDate();
  const target = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + months, 1, local.getUTCHours(), local.getUTCMinutes(), local.getUTCSeconds()));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last)); // 31st becomes the last day of a shorter month
  return new Date(target.getTime() - IST);
}

const shift = (date, frequency, i) => (frequency === 'MONTHLY' ? addMonthsIst(date, i) : new Date(date.getTime() + i * (frequency === 'BIWEEKLY' ? 14 : 7) * DAY));

// Occurrence i (0 = the original event). Anything with a date (deadline, early-bird end) moves by the same step.
function occurrence(event, frequency, i) {
  const startsAt = shift(event.startsAt, frequency, i);
  const delta = startsAt.getTime() - event.startsAt.getTime();
  const endsAt = frequency === 'MONTHLY' ? new Date(startsAt.getTime() + (event.endsAt.getTime() - event.startsAt.getTime())) : new Date(event.endsAt.getTime() + delta);
  const move = (d) => (d ? new Date(d.getTime() + (startsAt.getTime() - event.startsAt.getTime())) : null);
  return { startsAt, endsAt, registrationDeadline: move(event.registrationDeadline), earlyBirdUntil: move(event.earlyBirdUntil) };
}

const occurrences = (event, frequency, count) => Array.from({ length: count }, (_, i) => occurrence(event, frequency, i));

// Fields never copied from the original into a new occurrence.
const NOT_COPIED = ['id', 'createdAt', 'updatedAt', 'status', 'featured', 'rejectionReason', 'submittedAt', 'reviewedById', 'reviewedAt', 'seriesId', 'organizerId'];

function copyData(event, frequency, i) {
  const data = { ...event };
  NOT_COPIED.forEach((k) => delete data[k]);
  return { ...data, ...occurrence(event, frequency, i), status: 'DRAFT', featured: false, organizerId: event.organizerId };
}

module.exports = { FREQUENCIES, MAX_OCCURRENCES, occurrences, occurrence, copyData, addMonthsIst };
