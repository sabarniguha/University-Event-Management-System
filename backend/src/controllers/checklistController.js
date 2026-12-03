const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { canManageEvent, loadManagedEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const { audit } = require('../utils/audit');

const MAX_ITEMS = 15;
const clean = (s) => String(s || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const saveSchema = z.object({ items: z.array(z.string().trim().max(100)).max(MAX_ITEMS, `At most ${MAX_ITEMS} items`) });

// GET /api/checklist/event/:eventId  - visible to managers and to students registered for the event
const get = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, status: true, organizerId: true } });
  if (!event) throw new HttpError(404, 'Event not found');
  const manage = canManageEvent(req.user, event);
  let registered = false;
  if (req.user.role === 'STUDENT') {
    const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId: req.user.id } }, select: { status: true } });
    registered = Boolean(reg && reg.status === 'REGISTERED');
  }
  if (!manage && !(registered && event.status === 'PUBLISHED')) return res.json({ canManage: false, visible: false, items: [] });
  const items = await prisma.eventChecklistItem.findMany({
    where: { eventId }, orderBy: [{ position: 'asc' }, { id: 'asc' }], take: MAX_ITEMS,
    include: { ticks: { where: { userId: req.user.id }, select: { id: true } } },
  });
  res.json({ canManage: manage, visible: true, items: items.map((i) => ({ id: i.id, text: i.text, done: i.ticks.length > 0 })) });
});

// PUT /api/checklist/event/:eventId  { items: [text] }  - replace the list (organiser / co-organiser / admin).
// Items whose text is unchanged keep their id, so students' ticks are kept.
const save = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const event = await loadManagedEvent(eventId, req.user);
  const body = saveSchema.parse(req.body);
  const texts = [];
  for (const t of body.items.map(clean).filter(Boolean)) if (!texts.some((x) => x.toLowerCase() === t.toLowerCase())) texts.push(t);

  const current = await prisma.eventChecklistItem.findMany({ where: { eventId }, select: { id: true, text: true } });
  const byText = new Map(current.map((c) => [c.text.toLowerCase(), c.id]));
  const keep = new Set(texts.map((t) => byText.get(t.toLowerCase())).filter(Boolean));
  const drop = current.filter((c) => !keep.has(c.id)).map((c) => c.id);
  if (drop.length) await prisma.eventChecklistItem.deleteMany({ where: { id: { in: drop } } });
  for (let i = 0; i < texts.length; i += 1) {
    const id = byText.get(texts[i].toLowerCase());
    // eslint-disable-next-line no-await-in-loop
    if (id) await prisma.eventChecklistItem.update({ where: { id }, data: { position: i, text: texts[i] } });
    // eslint-disable-next-line no-await-in-loop
    else await prisma.eventChecklistItem.create({ data: { eventId, text: texts[i], position: i } });
  }
  // Tell registered students the first time a checklist appears (refKey keeps it to once).
  if (current.length === 0 && texts.length > 0 && event.status === 'PUBLISHED') {
    const regs = await prisma.registration.findMany({ where: { eventId, status: 'REGISTERED' }, select: { userId: true }, take: 10000 });
    await notify(prisma, regs.map((r) => r.userId), { title: `${event.title}: what to bring`, message: `The organiser shared a checklist of ${texts.length} thing${texts.length === 1 ? '' : 's'} to bring or do.`, link: `/events/${eventId}`, type: 'EVENT', refKey: `checklist:${eventId}` });
  }
  await audit(req, 'event.checklist_save', 'Event', eventId, { items: texts.length });
  res.json({ ok: true, count: texts.length });
});

// POST /api/checklist/item/:id/tick  { done }  (students registered for the event) - tick or untick for myself
const tick = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'item id');
  const { done } = z.object({ done: z.boolean() }).parse(req.body);
  const item = await prisma.eventChecklistItem.findUnique({ where: { id }, select: { id: true, eventId: true } });
  if (!item) throw new HttpError(404, 'Item not found');
  const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId: item.eventId, userId: req.user.id } }, select: { status: true } });
  if (!reg || reg.status !== 'REGISTERED') throw new HttpError(403, 'Only students registered for this event can tick items');
  if (done) await prisma.eventChecklistTick.upsert({ where: { itemId_userId: { itemId: id, userId: req.user.id } }, update: {}, create: { itemId: id, userId: req.user.id } });
  else await prisma.eventChecklistTick.deleteMany({ where: { itemId: id, userId: req.user.id } });
  res.json({ done });
});

module.exports = { get, save, tick };
