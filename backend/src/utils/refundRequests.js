// Refund requests: statuses and the shape sent to each reader.
const STATUSES = ['PENDING', 'APPROVED', 'DECLINED'];

// A request that was approved shows as REFUNDED once the money has actually gone back.
const display = (r) => (r.status === 'APPROVED' && r.payment && r.payment.status === 'REFUNDED' ? 'REFUNDED' : r.status);

const money = (p) => (p ? p.amount / 100 : 0);

const forStudent = (r) => ({
  id: r.id, reason: r.reason, status: display(r), decisionNote: r.decisionNote, decidedAt: r.decidedAt, createdAt: r.createdAt,
  amount: money(r.payment), event: r.event ? { id: r.event.id, title: r.event.title } : null,
});

const forManager = (r) => ({
  ...forStudent(r),
  student: r.user ? { name: r.user.name, email: r.user.email, studentId: r.user.studentId || null } : null,
  paymentStatus: r.payment ? r.payment.status : null,
});

// May this student ask for a refund on this payment right now?
function canRequest(payment, event, now = new Date()) {
  if (!payment || !event) return false;
  return payment.status === 'PAID' && Boolean(event.allowRefundRequests) && new Date(event.endsAt) > now;
}

module.exports = { STATUSES, display, forStudent, forManager, canRequest };
