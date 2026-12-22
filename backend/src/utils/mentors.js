// Mentor rules (pure helpers).
const MAX_PENDING = 5;
const clean = (v, max) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function parseProfile(b = {}) {
  const headline = clean(b.headline, 80);
  if (headline.length < 5) return { error: 'Write a headline, like "Software engineer at a startup, batch of 2022".' };
  const raw = Array.isArray(b.topics) ? b.topics : String(b.topics || '').split(',');
  const topics = [...new Set(raw.map((t) => clean(t, 24).toLowerCase()).filter(Boolean))].slice(0, 6);
  if (topics.length === 0) return { error: 'Add at least one topic you can help with.' };
  return { data: { headline, topics, bio: clean(b.bio, 400), active: b.active !== false } };
}

function parseRequest(b = {}) {
  const message = clean(b.message, 300);
  return message.length < 10 ? { error: 'Tell the mentor what you would like help with (at least 10 characters).' } : { message };
}

// Why this student can not ask this mentor (null = fine).
function requestProblem({ mentor, studentId, existing, pending }) {
  if (!mentor || !mentor.active) return 'This mentor is not taking requests.';
  if (mentor.userId === studentId) return 'You can not ask yourself.';
  if (existing) return 'You have already asked this mentor.';
  if (pending >= MAX_PENDING) return `You can have up to ${MAX_PENDING} open requests at a time.`;
  return null;
}

module.exports = { MAX_PENDING, parseProfile, parseRequest, requestProblem };
