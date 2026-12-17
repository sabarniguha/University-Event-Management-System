const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const B = require('../utils/buddies');

const joinSchema = z.object({ intro: z.string().trim().max(160).optional().or(z.literal('')) });
const userSel = { id: true, name: true, department: true, year: true, phone: true, email: true };

async function holdsSeat(userId, eventId) {
  const reg = await prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId } }, select: { status: true } });
  return Boolean(reg && reg.status === 'REGISTERED');
}

// Pairs `me` with the best student who is still looking (and still holds a seat). Runs inside a transaction.
async function tryMatch(tx, event, me) {
  const rows = await tx.eventBuddy.findMany({ where: { eventId: event.id, status: 'LOOKING', userId: { not: me.id } }, include: { user: { select: userSel } }, orderBy: { createdAt: 'asc' }, take: 200 });
  const seated = await tx.registration.findMany({ where: { eventId: event.id, status: 'REGISTERED', userId: { in: rows.map((r) => r.userId) } }, select: { userId: true } });
  const ok = new Set(seated.map((s) => s.userId));
  const best = B.pickPartner(me, rows.filter((r) => ok.has(r.userId)));
  if (!best) return null;
  const now = new Date();
  const a = await tx.eventBuddy.updateMany({ where: { eventId: event.id, userId: me.id, status: 'LOOKING' }, data: { status: 'MATCHED', partnerId: best.userId, matchedAt: now } });
  const b = await tx.eventBuddy.updateMany({ where: { id: best.id, status: 'LOOKING' }, data: { status: 'MATCHED', partnerId: me.id, matchedAt: now } });
  if (a.count !== 1 || b.count !== 1) throw new HttpError(409, 'Please try again.');
  await notify(tx, [me.id], { title: 'You have an attendance buddy', message: `You are paired with ${B.firstName(best.user.name)} for "${event.title}". Open the event to say hi.`, link: `/events/${event.id}`, type: 'GENERAL', refKey: `buddy:${event.id}:${me.id}:${best.userId}` });
  await notify(tx, [best.userId], { title: 'You have an attendance buddy', message: `You are paired with ${B.firstName(me.name)} for "${event.title}". Open the event to say hi.`, link: `/events/${event.id}`, type: 'GENERAL', refKey: `buddy:${event.id}:${best.userId}:${me.id}` });
  return best.userId;
}

const loadEvent = async (eventId) => {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, title: true, status: true, endsAt: true } });
  if (!event) throw new HttpError(404, 'Event not found');
  return event;
};

// If my buddy lost their seat, I go back to looking (and may be re-paired).
async function refresh(event, me, row) {
  if (!row || row.status !== 'MATCHED' || !row.partnerId) return row;
  if (await holdsSeat(row.partnerId, event.id)) return row;
  await prisma.$transaction(async (tx) => {
    await tx.eventBuddy.updateMany({ where: { id: row.id }, data: { status: 'LOOKING', partnerId: null, matchedAt: null } });
    await tx.eventBuddy.updateMany({ where: { eventId: event.id, userId: row.partnerId, partnerId: me.id }, data: { status: 'WITHDRAWN', partnerId: null } });
    await tryMatch(tx, event, me);
  }, { isolationLevel: 'Serializable' });
  return prisma.eventBuddy.findUnique({ where: { eventId_userId: { eventId: event.id, userId: me.id } } });
}

async function view(event, me) {
  let row = await prisma.eventBuddy.findUnique({ where: { eventId_userId: { eventId: event.id, userId: me.id } } });
  row = await refresh(event, me, row);
  const looking = await prisma.eventBuddy.count({ where: { eventId: event.id, status: 'LOOKING', userId: { not: me.id } } });
  let partner = null;
  if (row && row.status === 'MATCHED' && row.partnerId) {
    const [u, theirs] = await Promise.all([
      prisma.user.findUnique({ where: { id: row.partnerId }, select: userSel }),
      prisma.eventBuddy.findUnique({ where: { eventId_userId: { eventId: event.id, userId: row.partnerId } }, select: { intro: true } }),
    ]);
    partner = { ...B.partnerCard(u), intro: theirs?.intro || null };
  }
  return { allowed: true, mine: row && row.status !== 'WITHDRAWN' ? { status: row.status, intro: row.intro || null, partner } : null, looking };
}

// GET /api/buddies/event/:eventId
const status = asyncHandler(async (req, res) => {
  const event = await loadEvent(parseId(req.params.eventId, 'event id'));
  if (!(await holdsSeat(req.user.id, event.id))) return res.json({ allowed: false, mine: null, looking: 0 });
  const me = await prisma.user.findUnique({ where: { id: req.user.id }, select: userSel });
  res.json(await view(event, me));
});

// POST /api/buddies/event/:eventId { intro } - ask for a buddy; paired straight away if someone is already looking.
const join = asyncHandler(async (req, res) => {
  const event = await loadEvent(parseId(req.params.eventId, 'event id'));
  const b = joinSchema.parse(req.body || {});
  if (event.status !== 'PUBLISHED' || new Date(event.endsAt) <= new Date()) throw new HttpError(400, 'This event is not open.');
  if (!(await holdsSeat(req.user.id, event.id))) throw new HttpError(403, 'Only students registered for this event can find a buddy.');
  const me = await prisma.user.findUnique({ where: { id: req.user.id }, select: userSel });
  const where = { eventId_userId: { eventId: event.id, userId: me.id } };
  await prisma.$transaction(async (tx) => {
    const cur = await tx.eventBuddy.findUnique({ where });
    if (cur && cur.status !== 'WITHDRAWN') throw new HttpError(409, cur.status === 'MATCHED' ? 'You already have a buddy.' : 'You are already looking for a buddy.');
    const data = { status: 'LOOKING', partnerId: null, matchedAt: null, intro: B.clean(b.intro) || null };
    if (cur) await tx.eventBuddy.update({ where, data }); else await tx.eventBuddy.create({ data: { eventId: event.id, userId: me.id, ...data } });
    await tryMatch(tx, event, me);
  }, { isolationLevel: 'Serializable' });
  res.status(201).json(await view(event, me));
});

// DELETE /api/buddies/event/:eventId - leave. A buddy I had goes back to looking and may be re-paired.
const leave = asyncHandler(async (req, res) => {
  const event = await loadEvent(parseId(req.params.eventId, 'event id'));
  const where = { eventId_userId: { eventId: event.id, userId: req.user.id } };
  const cur = await prisma.eventBuddy.findUnique({ where });
  if (!cur || cur.status === 'WITHDRAWN') throw new HttpError(404, 'You are not looking for a buddy.');
  await prisma.$transaction(async (tx) => {
    await tx.eventBuddy.update({ where, data: { status: 'WITHDRAWN', partnerId: null, matchedAt: null } });
    if (cur.status === 'MATCHED' && cur.partnerId) {
      await tx.eventBuddy.updateMany({ where: { eventId: event.id, userId: cur.partnerId, partnerId: req.user.id }, data: { status: 'LOOKING', partnerId: null, matchedAt: null } });
      const them = await tx.user.findUnique({ where: { id: cur.partnerId }, select: userSel });
      await notify(tx, [cur.partnerId], { title: 'Your buddy cannot make it', message: `${B.firstName(req.user.name)} left the buddy pairing for "${event.title}". We are looking for someone new for you.`, link: `/events/${event.id}`, type: 'GENERAL', refKey: `buddy:${event.id}:left:${req.user.id}` });
      await tryMatch(tx, event, them);
    }
  }, { isolationLevel: 'Serializable' });
  res.json({ ok: true });
});

module.exports = { status, join, leave };
