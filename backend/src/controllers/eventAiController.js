const { z } = require('zod');
const asyncHandler = require('../utils/asyncHandler');
const HttpError = require('../utils/httpError');
const prisma = require('../utils/prismaClient');
const ai = require('../utils/eventAi');

const enabled = () => String(process.env.GROQ_API_KEY || '').trim().length > 0;
const models = () => [...new Set([String(process.env.GROQ_MODEL || '').trim() || 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'])];
const URL = 'https://api.groq.com/openai/v1/chat/completions';
const askGroq = (model, messages) => fetch(URL, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY.trim()}` },
  body: JSON.stringify({ model, temperature: 0.6, max_tokens: 3500, ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}), messages }),
  signal: AbortSignal.timeout(40000),
});

const body = z.object({
  prompt: z.string().trim().min(8, 'Describe the event in a few words').max(1500),
  // The organiser's own clock, "YYYY-MM-DDTHH:mm", so "next Friday" means their next Friday.
  now: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/).optional(),
});

// POST /api/event-ai/generate { prompt, now } -> { event }   (nothing is saved; the form shows it for review)
const generate = asyncHandler(async (req, res) => {
  const { prompt, now } = body.parse(req.body);
  if (!enabled()) throw new HttpError(503, 'The AI helper is not set up on this server yet.');
  const cats = await prisma.eventCategory.findMany({ select: { name: true } }).catch(() => []);
  const categories = cats.map((c) => c.name).filter(Boolean);
  if (!categories.length) categories.push('General');
  const localNow = ai.parseLocal(now) ? now.slice(0, 16) : ai.fmtLocal(new Date(Date.now() + 5.5 * 3600000));
  const ctx = { text: prompt, now: localNow, categories };

  let r;
  try {
    for (const m of models()) {
      // eslint-disable-next-line no-await-in-loop
      r = await askGroq(m, ai.prompt(ctx));
      if (r.ok || ![400, 404, 410].includes(r.status)) break;
    }
  } catch (e) {
    throw new HttpError(504, 'The AI helper took too long. Please try again.');
  }
  if (!r.ok) {
    console.error(`[event-ai] Groq answered ${r.status}`);
    throw new HttpError(502, 'The AI helper is busy right now. Please try again in a minute.');
  }
  const j = await r.json().catch(() => null);
  const raw = ai.extractJson(j?.choices?.[0]?.message?.content);
  if (!raw) throw new HttpError(502, 'The AI helper gave an unusable answer. Please try again.');
  const event = ai.clean(raw, ctx);
  if (event.title.length < 3 || event.description.length < 10) throw new HttpError(502, 'The AI helper gave an incomplete answer. Please try again.');
  res.json({ event });
});

module.exports = { generate };
