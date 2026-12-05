const prisma = require('../utils/prismaClient');
const asyncHandler = require('../utils/asyncHandler');
const { loadManagedEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { toBullets } = require('../utils/reportAi');
const S = require('../utils/feedbackSummary');

const enabled = () => String(process.env.GROQ_API_KEY || '').trim().length > 0;
const models = () => [...new Set([String(process.env.GROQ_MODEL || '').trim() || 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'])];
const URL = 'https://api.groq.com/openai/v1/chat/completions';
const askGroq = (model, messages) => fetch(URL, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY.trim()}` },
  body: JSON.stringify({ model, temperature: 0.3, max_tokens: 1000, ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}), messages }),
  signal: AbortSignal.timeout(25000),
});

// GET /api/feedback-summary/event/:eventId  (the event's organiser, co-organisers and admins)
// Reads the event's written comments itself (nothing is sent from the browser) and sends only the comment text and rating to the AI, never names.
const summary = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  const rows = await prisma.feedback.findMany({ where: { eventId }, orderBy: { createdAt: 'desc' }, take: 200, select: { rating: true, comment: true } });
  const base = S.fallback(rows);
  if (base.count === 0) return res.json({ source: 'basic', ...base });
  if (!enabled()) return res.json({ source: 'basic', ...base });
  try {
    let r;
    for (const m of models()) {
      // eslint-disable-next-line no-await-in-loop
      r = await askGroq(m, S.prompt(event.title, rows));
      if (r.ok || ![400, 404, 410].includes(r.status)) break;
    }
    if (!r.ok) { console.error(`[feedback-summary] Groq answered ${r.status}`); return res.json({ source: 'basic', ...base }); }
    const j = await r.json().catch(() => null);
    const bullets = toBullets(j?.choices?.[0]?.message?.content);
    return res.json(bullets.length ? { source: 'ai', ...base, bullets } : { source: 'basic', ...base });
  } catch (e) {
    return res.json({ source: 'basic', ...base });
  }
});

module.exports = { summary };
