const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { loadManagedEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const G = require('../utils/green');

const view = (row, tickets) => {
  const g = row || { wasteKg: 0, recycledKg: 0, foodDonatedKg: 0, reusableCups: 0, practices: [] };
  const score = G.scoreOf(g);
  return { logged: Boolean(row), wasteKg: g.wasteKg, recycledKg: g.recycledKg, foodDonatedKg: g.foodDonatedKg, reusableCups: g.reusableCups, practices: g.practices, score, grade: G.gradeOf(score), paperSavedSheets: g.practices.includes('digital-tickets') ? tickets * G.PAPER_PER_TICKET : 0 };
};
const tickets = (eventId) => prisma.registration.count({ where: { eventId, status: 'REGISTERED' } });

// GET /api/green/event/:eventId (organiser view, with the list of habits)
const get = asyncHandler(async (req, res) => {
  const event = await loadManagedEvent(parseId(req.params.eventId, 'event id'), req.user);
  const [row, n] = await Promise.all([prisma.eventGreen.findUnique({ where: { eventId: event.id } }), tickets(event.id)]);
  res.json({ ...view(row, n), options: G.PRACTICES });
});

// PUT /api/green/event/:eventId
const save = asyncHandler(async (req, res) => {
  const event = await loadManagedEvent(parseId(req.params.eventId, 'event id'), req.user);
  const p = G.parseLog(req.body);
  if (p.error) throw new HttpError(400, p.error);
  const row = await prisma.eventGreen.upsert({ where: { eventId: event.id }, create: { eventId: event.id, ...p.data }, update: { ...p.data, updatedAt: new Date() } });
  res.json({ ...view(row, await tickets(event.id)), options: G.PRACTICES });
});

// GET /api/green/public/:eventId -> the score for the event page (only once an organiser has logged something)
const publicView = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { status: true } });
  const row = event && event.status === 'PUBLISHED' ? await prisma.eventGreen.findUnique({ where: { eventId } }) : null;
  if (!row) return res.json({ logged: false });
  res.json(view(row, await tickets(eventId)));
});

// GET /api/green/campus -> totals and the greenest events
const campus = asyncHandler(async (req, res) => {
  const rows = await prisma.eventGreen.findMany({ where: { event: { status: 'PUBLISHED' } }, include: { event: { select: { id: true, title: true } } }, take: 500 });
  const sum = (k) => Math.round(rows.reduce((a, r) => a + r[k], 0) * 10) / 10;
  const top = rows.map((r) => ({ id: r.event.id, title: r.event.title, score: G.scoreOf(r) })).filter((r) => r.score > 0).sort((a, b) => b.score - a.score).slice(0, 5);
  res.json({ events: rows.length, wasteKg: sum('wasteKg'), recycledKg: sum('recycledKg'), foodDonatedKg: sum('foodDonatedKg'), reusableCups: rows.reduce((a, r) => a + r.reusableCups, 0), top });
});

module.exports = { get, save, publicView, campus };
