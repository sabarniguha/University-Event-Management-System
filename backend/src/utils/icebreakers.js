const crypto = require('crypto');

// Icebreakers (pure helpers). Nothing is stored: cards are worked out from the event and the student, so they are always the same for the same person.
const STARTERS = [
  'What made you sign up for this event?',
  'What is one thing you hope to take away from today?',
  'Which session or part are you most looking forward to?',
  'What are you studying, and what is the best class so far?',
  'What is the best event you have been to on campus?',
  'Is there a skill you are trying to learn this semester?',
  'What is your go-to way to relax after a long week?',
  'If you could add one thing to campus life, what would it be?',
];
const FIND = [
  'Find someone from a different department',
  'Find someone in a different year',
  'Find someone who is here for the first time',
  'Find someone who has been to 5 or more events',
  'Find someone who plays an instrument',
  'Find someone who speaks 3 languages',
  'Find someone who has a hobby you have never tried',
  'Find someone who travelled recently',
  'Find someone who likes the same music as you',
  'Find someone who has built a project',
  'Find someone who is wearing your favourite colour',
  'Find someone who is a morning person',
];
const BY_TOPIC = [
  [/hack|code|coding|tech|software|ai\b|robot/i, ['Find someone who has shipped an app', 'Find someone who knows a language you do not']],
  [/music|dance|cultural|art|drama|film|photo/i, ['Find someone who performs on stage', 'Find someone with a favourite film you have not seen']],
  [/sport|football|cricket|run|marathon|fitness|yoga/i, ['Find someone who plays a sport you have never tried', 'Find someone who works out before class']],
  [/career|placement|intern|startup|business|entrepreneur/i, ['Find someone who has done an internship', 'Find someone with a startup idea']],
];

const seedOf = (...parts) => crypto.createHash('sha256').update(parts.join(':')).digest();

// Picks n items in a stable shuffled order for a given seed.
function pick(list, seed, n) {
  const keyed = list.map((v, i) => ({ v, k: seed[i % seed.length] * 256 + seed[(i * 7 + 3) % seed.length] + i / 1000 }));
  return keyed.sort((a, b) => a.k - b.k).slice(0, n).map((x) => x.v);
}

function buildCard({ event, userId }) {
  const text = `${event.title || ''} ${event.category || ''} ${event.description || ''}`;
  const topical = BY_TOPIC.filter(([re]) => re.test(text)).flatMap(([, l]) => l);
  const seed = seedOf(event.id, userId);
  const pool = [...new Set([...topical, ...FIND])];
  const first = pick(topical, seed, 2);
  const rest = pick(pool.filter((x) => !first.includes(x)), seed, 7 - first.length);
  return { starters: pick(STARTERS, seedOf(event.id), 3), tasks: [...first, ...rest].slice(0, 6) };
}

module.exports = { STARTERS, FIND, buildCard, pick };
