const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { loadManagedEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { audit } = require('../utils/audit');
const { summarise, rupeesFromPaise, INCOME_CATEGORIES, EXPENSE_CATEGORIES } = require('../utils/budget');

const itemSchema = z.object({
  kind: z.enum(['INCOME', 'EXPENSE']),
  category: z.string().trim().min(2).max(40),
  label: z.string().trim().min(2, 'Describe this line').max(120),
  amount: z.coerce.number().int('Enter whole rupees').min(1, 'Amount must be at least 1').max(100000000),
  note: z.string().trim().max(300).optional().nullable().transform((v) => v || null),
});

const feeIncome = async (eventId) => {
  const a = await prisma.payment.aggregate({ where: { eventId, status: 'PAID' }, _sum: { amount: true }, _count: { _all: true } });
  return { rupees: rupeesFromPaise(a._sum.amount), count: a._count._all };
};

// GET /api/budget/event/:eventId  (organiser / admin)
const forEvent = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  const [items, fees] = await Promise.all([
    prisma.eventBudgetItem.findMany({ where: { eventId }, orderBy: [{ kind: 'asc' }, { createdAt: 'asc' }] }),
    feeIncome(eventId),
  ]);
  const registered = await prisma.registration.count({ where: { eventId, status: 'REGISTERED' } });
  const totals = summarise(items, fees.rupees);
  res.json({
    event: { id: event.id, title: event.title, startsAt: event.startsAt },
    items, totals, paidTickets: fees.count, registered,
    costPerAttendee: registered ? Math.round((totals.totalExpenses / registered) * 100) / 100 : null,
    categories: { INCOME: INCOME_CATEGORIES, EXPENSE: EXPENSE_CATEGORIES },
  });
});

// POST /api/budget/event/:eventId
const add = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  await loadManagedEvent(eventId, req.user);
  const data = itemSchema.parse(req.body);
  const item = await prisma.eventBudgetItem.create({ data: { ...data, eventId, createdById: req.user.id } });
  await audit(req, 'budget.add', 'Event', eventId, { kind: data.kind, amount: data.amount });
  res.status(201).json({ item });
});

// PUT /api/budget/event/:eventId/:itemId
const update = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const itemId = parseId(req.params.itemId, 'item id');
  await loadManagedEvent(eventId, req.user);
  const data = itemSchema.parse(req.body);
  const done = await prisma.eventBudgetItem.updateMany({ where: { id: itemId, eventId }, data });
  if (done.count === 0) throw new HttpError(404, 'Budget line not found');
  await audit(req, 'budget.update', 'Event', eventId, { itemId });
  res.json({ ok: true });
});

// DELETE /api/budget/event/:eventId/:itemId
const remove = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const itemId = parseId(req.params.itemId, 'item id');
  await loadManagedEvent(eventId, req.user);
  const done = await prisma.eventBudgetItem.deleteMany({ where: { id: itemId, eventId } });
  if (done.count === 0) throw new HttpError(404, 'Budget line not found');
  await audit(req, 'budget.remove', 'Event', eventId, { itemId });
  res.json({ ok: true });
});

// GET /api/budget/overview  (admin) - every event that has budget lines or paid fees, newest first
const overview = asyncHandler(async (req, res) => {
  const [items, paid] = await Promise.all([
    prisma.eventBudgetItem.findMany({ select: { eventId: true, kind: true, category: true, amount: true } }),
    prisma.payment.groupBy({ by: ['eventId'], where: { status: 'PAID' }, _sum: { amount: true } }),
  ]);
  const ids = [...new Set([...items.map((i) => i.eventId), ...paid.map((p) => p.eventId)])];
  const events = ids.length ? await prisma.event.findMany({ where: { id: { in: ids } }, select: { id: true, title: true, startsAt: true, organizer: { select: { name: true } } }, orderBy: { startsAt: 'desc' }, take: 200 }) : [];
  const feeBy = new Map(paid.map((p) => [p.eventId, rupeesFromPaise(p._sum.amount)]));
  const rows = events.map((e) => ({ eventId: e.id, title: e.title, startsAt: e.startsAt, organizer: e.organizer?.name || '', ...summarise(items.filter((i) => i.eventId === e.id), feeBy.get(e.id) || 0) }));
  const total = rows.reduce((a, r) => ({ income: a.income + r.totalIncome, expenses: a.expenses + r.totalExpenses, sponsors: a.sponsors + r.sponsorIncome }), { income: 0, expenses: 0, sponsors: 0 });
  res.json({ events: rows.map(({ byCategory, ...r }) => r), totals: { ...total, net: total.income - total.expenses } });
});

module.exports = { forEvent, add, update, remove, overview };
