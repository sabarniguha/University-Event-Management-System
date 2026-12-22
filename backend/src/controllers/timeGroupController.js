const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const { shortName } = require('../utils/rewards');
const G = require('../utils/timeGroups');

const mineOr404 = async (groupId, userId) => {
  const m = await prisma.timeGroupMember.findUnique({ where: { groupId_userId: { groupId, userId } } });
  if (!m) throw new HttpError(404, 'Group not found');
};

// GET /api/time-groups -> my groups
const list = asyncHandler(async (req, res) => {
  const rows = await prisma.timeGroup.findMany({
    where: { members: { some: { userId: req.user.id } } }, orderBy: { createdAt: 'desc' }, take: G.MAX_GROUPS,
    include: { members: { select: { userId: true, user: { select: { name: true } } } } },
  });
  res.json({ max: G.MAX_MEMBERS, groups: rows.map((g) => ({ id: g.id, name: g.name, code: g.code, isOwner: g.ownerId === req.user.id, members: g.members.map((m) => ({ id: m.userId, name: shortName(m.user.name) })) })) });
});

// POST /api/time-groups { name }
const create = asyncHandler(async (req, res) => {
  const name = G.cleanName(req.body.name);
  if (name.length < 2) throw new HttpError(400, 'Give the group a name.');
  const count = await prisma.timeGroupMember.count({ where: { userId: req.user.id } });
  if (count >= G.MAX_GROUPS) throw new HttpError(400, `You can be in up to ${G.MAX_GROUPS} groups.`);
  const group = await prisma.timeGroup.create({ data: { name, code: G.newCode(), ownerId: req.user.id, members: { create: { userId: req.user.id } } } });
  res.status(201).json({ id: group.id, code: group.code });
});

// POST /api/time-groups/join { code }
const join = asyncHandler(async (req, res) => {
  const code = G.normCode(req.body.code);
  const group = code.length === 6 ? await prisma.timeGroup.findUnique({ where: { code }, include: { _count: { select: { members: true } } } }) : null;
  if (!group) throw new HttpError(404, 'No group has that code.');
  const already = await prisma.timeGroupMember.findUnique({ where: { groupId_userId: { groupId: group.id, userId: req.user.id } } });
  if (already) throw new HttpError(409, 'You are already in this group.');
  if (group._count.members >= G.MAX_MEMBERS) throw new HttpError(409, `This group is full (${G.MAX_MEMBERS} people).`);
  if ((await prisma.timeGroupMember.count({ where: { userId: req.user.id } })) >= G.MAX_GROUPS) throw new HttpError(400, `You can be in up to ${G.MAX_GROUPS} groups.`);
  await prisma.timeGroupMember.create({ data: { groupId: group.id, userId: req.user.id } });
  res.status(201).json({ id: group.id, name: group.name });
});

// GET /api/time-groups/:id/fits -> events in the next 30 days that clash with nobody's classes
const fits = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'group id');
  await mineOr404(id, req.user.id);
  const members = await prisma.timeGroupMember.findMany({ where: { groupId: id }, select: { userId: true } });
  const slots = await prisma.classSlot.findMany({ where: { userId: { in: members.map((m) => m.userId) } }, take: 60 * G.MAX_MEMBERS });
  const byUser = new Map(members.map((m) => [m.userId, []]));
  slots.forEach((s) => byUser.get(s.userId).push(s));
  const withTimetable = new Map([...byUser].filter(([, v]) => v.length > 0));
  const now = new Date();
  const events = await prisma.event.findMany({
    where: { status: 'PUBLISHED', endsAt: { gt: now }, startsAt: { lt: new Date(now.getTime() + 30 * 24 * 3600 * 1000) }, OR: [{ registrationDeadline: null }, { registrationDeadline: { gt: now } }] },
    orderBy: { startsAt: 'asc' }, take: 100, select: { id: true, title: true, venue: true, startsAt: true, endsAt: true },
  });
  res.json({ members: members.length, withTimetable: withTimetable.size, events: G.commonFree(events, withTimetable).slice(0, 12) });
});

// DELETE /api/time-groups/:id/leave
const leave = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'group id');
  await mineOr404(id, req.user.id);
  await prisma.timeGroupMember.delete({ where: { groupId_userId: { groupId: id, userId: req.user.id } } });
  if ((await prisma.timeGroupMember.count({ where: { groupId: id } })) === 0) await prisma.timeGroup.delete({ where: { id } });
  res.json({ left: true });
});

module.exports = { list, create, join, fits, leave };
