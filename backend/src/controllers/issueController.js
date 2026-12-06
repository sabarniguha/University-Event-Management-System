const { z } = require('zod');
const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const { notify, notifyAdmins } = require('../utils/notify');
const { audit } = require('../utils/audit');
const I = require('../utils/issues');

const createSchema = z.object({
  category: z.enum(I.CATEGORIES),
  subject: z.string().trim().min(3, 'Write a short title').max(120),
  details: z.string().trim().min(10, 'Please describe what happened (at least 10 characters)').max(2000),
  location: z.string().trim().max(120).optional().or(z.literal('')),
  eventId: z.number().int().positive().optional().nullable(),
  anonymous: z.boolean().optional(),
});
const updateSchema = z.object({
  status: z.enum(I.STATUSES).optional(),
  adminNote: z.string().trim().max(1000).optional(),
}).refine((v) => v.status || v.adminNote !== undefined, { message: 'Nothing to update' });

const withEvent = { event: { select: { id: true, title: true } } };

// POST /api/issues  (any signed-in user)
const create = asyncHandler(async (req, res) => {
  const b = createSchema.parse(req.body);
  let eventId = null;
  if (b.eventId) {
    const ev = await prisma.event.findUnique({ where: { id: b.eventId }, select: { id: true } });
    if (!ev) throw new HttpError(404, 'Event not found');
    eventId = ev.id;
  }
  const row = await prisma.issueReport.create({
    data: { userId: req.user.id, category: b.category, subject: I.clean(b.subject), details: I.clean(b.details), location: I.clean(b.location) || null, eventId, anonymous: Boolean(b.anonymous) },
    include: withEvent,
  });
  const urgent = I.URGENT.includes(row.category);
  try {
    await notifyAdmins(null, { title: urgent ? 'Urgent report received' : 'New issue report', message: row.subject.slice(0, 120), link: '/admin/issues', type: 'GENERAL', refKey: `issue:${row.id}:new` });
  } catch (e) { /* the report is saved even if the alert fails */ }
  res.status(201).json({ report: I.forOwner(row) });
});

// GET /api/issues/mine
const mine = asyncHandler(async (req, res) => {
  const rows = await prisma.issueReport.findMany({ where: { userId: req.user.id }, include: withEvent, orderBy: { createdAt: 'desc' }, take: 100 });
  res.json({ reports: rows.map(I.forOwner) });
});

// GET /api/issues?status=OPEN  (admins)
const list = asyncHandler(async (req, res) => {
  const status = I.STATUSES.includes(req.query.status) ? req.query.status : undefined;
  const [rows, grouped] = await Promise.all([
    prisma.issueReport.findMany({ where: status ? { status } : {}, include: { ...withEvent, user: { select: { name: true, email: true, role: true, department: true } } }, orderBy: { createdAt: 'desc' }, take: 300 }),
    prisma.issueReport.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);
  const counts = Object.fromEntries(I.STATUSES.map((s) => [s, 0]));
  grouped.forEach((g) => { counts[g.status] = g._count._all; });
  const reports = rows.map(I.forAdmin).sort((a, b) => (Number(b.urgent && b.status === 'OPEN') - Number(a.urgent && a.status === 'OPEN')));
  res.json({ reports, counts });
});

// PATCH /api/issues/:id  (admins) - change status and/or leave a note; the sender is told.
const update = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'report id');
  const b = updateSchema.parse(req.body);
  const old = await prisma.issueReport.findUnique({ where: { id }, select: { id: true, userId: true, subject: true, status: true } });
  if (!old) throw new HttpError(404, 'Report not found');
  const data = {};
  if (b.status) { data.status = b.status; data.resolvedAt = ['RESOLVED', 'DISMISSED'].includes(b.status) ? new Date() : null; }
  if (b.adminNote !== undefined) data.adminNote = I.clean(b.adminNote) || null;
  const row = await prisma.issueReport.update({ where: { id }, data, include: { ...withEvent, user: { select: { name: true, email: true, role: true, department: true } } } });
  await audit(req, 'issue.update', 'IssueReport', id, { status: row.status });
  const changed = (b.status && b.status !== old.status) || b.adminNote;
  if (changed) {
    try {
      await notify(null, [old.userId], { title: 'Update on your report', message: `"${old.subject.slice(0, 60)}" is now ${row.status.replace('_', ' ').toLowerCase()}.`, link: '/report-issue', type: 'GENERAL', refKey: `issue:${id}:${row.status}:${Date.now()}` });
    } catch (e) { /* ignore */ }
  }
  res.json({ report: I.forAdmin(row) });
});

module.exports = { create, mine, list, update };
