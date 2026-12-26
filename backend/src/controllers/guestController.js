const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { loadManagedEvent } = require('../utils/access');
const { parseId } = require('../utils/validators');
const { audit } = require('../utils/audit');
const { shortName } = require('../utils/rewards');
const G = require('../utils/guests');

const cfgOf = (eventId) => prisma.eventGuestConfig.findUnique({ where: { eventId } });
const shapePass = (p) => ({ id: p.id, guestName: p.guestName, guestContact: p.guestContact, code: p.code, status: p.status, checkedInAt: p.checkedInAt });

// GET /api/guests/event/:eventId (student) -> are guests allowed, and my passes
const mine = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const [config, passes, reg] = await Promise.all([
    cfgOf(eventId),
    prisma.guestPass.findMany({ where: { eventId, hostId: req.user.id, status: { not: 'CANCELLED' } }, orderBy: { createdAt: 'asc' } }),
    prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId: req.user.id } }, select: { status: true } }),
  ]);
  const enabled = Boolean(config && config.enabled);
  res.json({ enabled, canAdd: enabled && Boolean(reg && reg.status === 'REGISTERED'), perStudent: config ? config.perStudent : 0, passes: passes.map(shapePass) });
});

// POST /api/guests/event/:eventId { guestName, guestContact }
const issue = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const g = G.parseGuest(req.body);
  if (g.error) throw new HttpError(400, g.error);
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, status: true, endsAt: true } });
  const [config, reg, hostActive, totalActive] = await Promise.all([
    cfgOf(eventId),
    prisma.registration.findUnique({ where: { eventId_userId: { eventId, userId: req.user.id } }, select: { status: true } }),
    prisma.guestPass.count({ where: { eventId, hostId: req.user.id, status: { not: 'CANCELLED' } } }),
    prisma.guestPass.count({ where: { eventId, status: { not: 'CANCELLED' } } }),
  ]);
  const p = G.issueProblem({ event, config, reg, hostActive, totalActive });
  if (p) throw new HttpError(409, p);
  const pass = await prisma.guestPass.create({ data: { eventId, hostId: req.user.id, ...g.data, code: G.newCode() } });
  res.status(201).json({ pass: shapePass(pass) });
});

// DELETE /api/guests/:id (the host cancels a pass that has not been used)
const cancel = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'pass id');
  const pass = await prisma.guestPass.findUnique({ where: { id } });
  if (!pass || pass.hostId !== req.user.id) throw new HttpError(404, 'Guest pass not found');
  if (pass.status === 'CHECKED_IN') throw new HttpError(409, 'This guest has already checked in.');
  await prisma.guestPass.update({ where: { id }, data: { status: 'CANCELLED' } });
  res.json({ cancelled: true });
});

// GET /api/guests/event/:eventId/manage (organiser)
const manage = asyncHandler(async (req, res) => {
  const event = await loadManagedEvent(parseId(req.params.eventId, 'event id'), req.user);
  const [config, passes] = await Promise.all([cfgOf(event.id), prisma.guestPass.findMany({ where: { eventId: event.id, status: { not: 'CANCELLED' } }, orderBy: { createdAt: 'asc' }, include: { host: { select: { name: true } } }, take: 1000 })]);
  res.json({
    config: config ? { enabled: config.enabled, perStudent: config.perStudent, totalLimit: config.totalLimit } : { enabled: false, perStudent: 1, totalLimit: null },
    total: passes.length, checkedIn: passes.filter((p) => p.status === 'CHECKED_IN').length,
    passes: passes.map((p) => ({ ...shapePass(p), host: shortName(p.host.name) })),
  });
});

// PUT /api/guests/event/:eventId/config (organiser)
const saveConfig = asyncHandler(async (req, res) => {
  const event = await loadManagedEvent(parseId(req.params.eventId, 'event id'), req.user);
  const c = G.parseConfig(req.body);
  if (c.error) throw new HttpError(400, c.error);
  await prisma.eventGuestConfig.upsert({ where: { eventId: event.id }, create: { eventId: event.id, ...c.data }, update: c.data });
  await audit(req, 'event.guest_config', 'Event', event.id, c.data);
  res.json({ saved: true });
});

// POST /api/guests/event/:eventId/checkin { code } (organiser)
const checkin = asyncHandler(async (req, res) => {
  const event = await loadManagedEvent(parseId(req.params.eventId, 'event id'), req.user);
  const code = G.normCode(req.body.code);
  const pass = code ? await prisma.guestPass.findUnique({ where: { code }, include: { host: { select: { name: true } } } }) : null;
  if (!pass || pass.eventId !== event.id) throw new HttpError(404, 'No guest pass with that code for this event.');
  if (pass.status === 'CANCELLED') throw new HttpError(409, 'This pass was cancelled.');
  if (pass.status === 'CHECKED_IN') throw new HttpError(409, `${pass.guestName} already checked in.`);
  const done = await prisma.guestPass.updateMany({ where: { id: pass.id, status: 'ISSUED' }, data: { status: 'CHECKED_IN', checkedInAt: new Date() } });
  if (done.count === 0) throw new HttpError(409, 'This guest already checked in.');
  res.json({ guestName: pass.guestName, host: shortName(pass.host.name) });
});

module.exports = { mine, issue, cancel, manage, saveConfig, checkin };
