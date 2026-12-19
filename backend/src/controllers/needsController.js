const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { loadManagedEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const { audit } = require('../utils/audit');
const N = require('../utils/needs');

const OFF = { askFood: false, askShirt: false, askAccess: false };
const getConfig = async (eventId) => {
  const c = await prisma.eventNeedsConfig.findUnique({ where: { eventId } });
  return c ? { askFood: c.askFood, askShirt: c.askShirt, askAccess: c.askAccess } : { ...OFF };
};
const anyOn = (c) => c.askFood || c.askShirt || c.askAccess;

// ---- student ----

// GET /api/needs/event/:eventId/mine -> { config, mine, eligible }
const mine = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const config = await getConfig(eventId);
  if (!anyOn(config)) return res.json({ config, mine: null, eligible: false });
  const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId: req.user.id } }, select: { status: true } });
  const eligible = Boolean(reg && !['CANCELLED', 'REJECTED'].includes(reg.status));
  const row = eligible ? await prisma.registrationNeeds.findUnique({ where: { eventId_userId: { eventId, userId: req.user.id } } }) : null;
  res.json({ config, eligible, mine: row ? { food: row.food, allergies: row.allergies, shirtSize: row.shirtSize, accessNeeds: row.accessNeeds } : null });
});

// PUT /api/needs/event/:eventId/mine
const saveMine = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const config = await getConfig(eventId);
  if (!anyOn(config)) throw new HttpError(409, 'This event is not asking for these details.');
  const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId: req.user.id } }, select: { status: true } });
  if (!reg || ['CANCELLED', 'REJECTED'].includes(reg.status)) throw new HttpError(403, 'Register for the event first.');
  const r = N.cleanAnswers(config, req.body);
  if (r.error) throw new HttpError(400, r.error);
  await prisma.registrationNeeds.upsert({ where: { eventId_userId: { eventId, userId: req.user.id } }, update: r.data, create: { eventId, userId: req.user.id, ...r.data } });
  res.json({ saved: true });
});

// ---- organiser / admin ----

async function seatRows(eventId, config) {
  const [regs, answers] = await Promise.all([
    prisma.registration.findMany({ where: { eventId, status: 'REGISTERED' }, include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: 'asc' }, take: 5000 }),
    prisma.registrationNeeds.findMany({ where: { eventId } }),
  ]);
  const by = new Map(answers.map((a) => [a.userId, a]));
  return regs.map((r) => { const a = by.get(r.userId) || {}; return { name: r.user.name, email: r.user.email, food: a.food || null, allergies: a.allergies || null, shirtSize: a.shirtSize || null, accessNeeds: a.accessNeeds || null }; });
}

// GET /api/needs/event/:eventId/summary
const summary = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  const config = await getConfig(eventId);
  const rows = anyOn(config) ? await seatRows(eventId, config) : [];
  res.json({ event: { id: event.id, title: event.title }, config, summary: anyOn(config) ? N.summarize(config, rows) : null });
});

// GET /api/needs/event/:eventId/export  (CSV of everyone holding a seat)
const exportCsv = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  await loadManagedEvent(eventId, req.user);
  const config = await getConfig(eventId);
  if (!anyOn(config)) throw new HttpError(409, 'Turn on at least one question first.');
  const csv = N.toCsv(config, await seatRows(eventId, config));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="needs-event-${eventId}.csv"`);
  res.send(`\ufeff${csv}`);
});

const cfgBody = z.object({ askFood: z.boolean(), askShirt: z.boolean(), askAccess: z.boolean() });

// PUT /api/needs/event/:eventId/config  - turn questions on or off. Newly turned on: students who already hold a seat are asked.
const saveConfig = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  const b = cfgBody.parse(req.body);
  const before = await getConfig(eventId);
  await prisma.eventNeedsConfig.upsert({ where: { eventId }, update: b, create: { eventId, ...b } });
  const newlyOn = (b.askFood && !before.askFood) || (b.askShirt && !before.askShirt) || (b.askAccess && !before.askAccess);
  if (newlyOn && event.status === 'PUBLISHED') {
    const regs = await prisma.registration.findMany({ where: { eventId, status: { in: ['REGISTERED', 'WAITLISTED'] } }, select: { userId: true }, take: 5000 });
    await notify(prisma, regs.map((r) => r.userId), { title: 'A few quick details please', message: `"${event.title}" would like to know your ${[b.askFood && 'food preference', b.askShirt && 'T-shirt size', b.askAccess && 'accessibility needs'].filter(Boolean).join(', ')}. It takes a moment on the event page.`, link: `/events/${eventId}`, type: 'GENERAL', refKey: `needs:${eventId}:${b.askFood ? 'f' : ''}${b.askShirt ? 's' : ''}${b.askAccess ? 'a' : ''}` });
  }
  await audit(req, 'needs.config', 'Event', eventId, b);
  res.json({ config: b });
});

module.exports = { mine, saveMine, summary, exportCsv, saveConfig };
