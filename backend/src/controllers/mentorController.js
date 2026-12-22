const prisma = require('../utils/prismaClient');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { parseId } = require('../utils/validators');
const { notify } = require('../utils/notify');
const { shortName } = require('../utils/rewards');
const M = require('../utils/mentors');

// GET /api/mentors?topic= -> active mentors
const directory = asyncHandler(async (req, res) => {
  const topic = String(req.query.topic || '').trim().toLowerCase().slice(0, 24);
  const rows = await prisma.mentorProfile.findMany({ where: { active: true, user: { isActive: true } }, include: { user: { select: { name: true, department: true } } }, orderBy: { createdAt: 'desc' }, take: 100 });
  const mine = req.user.role === 'STUDENT' ? await prisma.mentorRequest.findMany({ where: { studentId: req.user.id }, select: { mentorId: true, status: true } }) : [];
  const status = new Map(mine.map((r) => [r.mentorId, r.status]));
  res.json({ mentors: rows.filter((r) => !topic || r.topics.includes(topic)).map((r) => ({ userId: r.userId, name: shortName(r.user.name), department: r.user.department || null, headline: r.headline, topics: r.topics, bio: r.bio, myRequest: status.get(r.userId) || null, isMe: r.userId === req.user.id })) });
});

// GET /api/mentors/me -> my own profile and the requests sent to me
const me = asyncHandler(async (req, res) => {
  const [profile, incoming, sent] = await Promise.all([
    prisma.mentorProfile.findUnique({ where: { userId: req.user.id } }),
    prisma.mentorRequest.findMany({ where: { mentorId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 50, include: { student: { select: { name: true, email: true, department: true } } } }),
    prisma.mentorRequest.findMany({ where: { studentId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 50, include: { mentor: { select: { name: true, email: true } } } }),
  ]);
  res.json({
    profile: profile ? { headline: profile.headline, topics: profile.topics, bio: profile.bio, active: profile.active } : null,
    incoming: incoming.map((r) => ({ id: r.id, message: r.message, status: r.status, createdAt: r.createdAt, name: r.status === 'ACCEPTED' ? r.student.name : shortName(r.student.name), department: r.student.department || null, email: r.status === 'ACCEPTED' ? r.student.email : null })),
    sent: sent.map((r) => ({ id: r.id, mentor: r.status === 'ACCEPTED' ? r.mentor.name : shortName(r.mentor.name), status: r.status, createdAt: r.createdAt, email: r.status === 'ACCEPTED' ? r.mentor.email : null })),
  });
});

// PUT /api/mentors/me
const saveProfile = asyncHandler(async (req, res) => {
  const p = M.parseProfile(req.body);
  if (p.error) throw new HttpError(400, p.error);
  await prisma.mentorProfile.upsert({ where: { userId: req.user.id }, create: { userId: req.user.id, ...p.data }, update: p.data });
  res.json({ saved: true });
});

// POST /api/mentors/:userId/request { message } (students)
const request = asyncHandler(async (req, res) => {
  const mentorId = parseId(req.params.userId, 'mentor id');
  const m = M.parseRequest(req.body);
  if (m.error) throw new HttpError(400, m.error);
  const [mentor, existing, pending] = await Promise.all([
    prisma.mentorProfile.findUnique({ where: { userId: mentorId } }),
    prisma.mentorRequest.findUnique({ where: { mentorId_studentId: { mentorId, studentId: req.user.id } } }),
    prisma.mentorRequest.count({ where: { studentId: req.user.id, status: 'PENDING' } }),
  ]);
  const p = M.requestProblem({ mentor, studentId: req.user.id, existing, pending });
  if (p) throw new HttpError(409, p);
  await prisma.mentorRequest.create({ data: { mentorId, studentId: req.user.id, message: m.message } });
  await notify(prisma, mentorId, { title: 'A student would like your advice', message: `${shortName(req.user.name)}: "${m.message}"`, link: '/mentors', type: 'GENERAL', refKey: `mentor:${mentorId}:${req.user.id}` });
  res.status(201).json({ sent: true });
});

// POST /api/mentors/requests/:id/respond { accept }
const respond = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'request id');
  const row = await prisma.mentorRequest.findUnique({ where: { id } });
  if (!row || row.mentorId !== req.user.id) throw new HttpError(404, 'Request not found');
  if (row.status !== 'PENDING') throw new HttpError(409, 'You have already answered this request.');
  const accept = req.body.accept === true;
  await prisma.mentorRequest.update({ where: { id }, data: { status: accept ? 'ACCEPTED' : 'DECLINED', respondedAt: new Date() } });
  await notify(prisma, row.studentId, { title: accept ? 'A mentor said yes' : 'A mentor can not help right now', message: accept ? `${shortName(req.user.name)} accepted. Open Mentors to see how to reach them.` : `${shortName(req.user.name)} is not able to take this request. Try another mentor.`, link: '/mentors', type: 'GENERAL', refKey: `mentor-reply:${id}` });
  res.json({ status: accept ? 'ACCEPTED' : 'DECLINED' });
});

module.exports = { directory, me, saveProfile, request, respond };
