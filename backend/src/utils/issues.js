// Issue / safety reports: allowed values and small helpers.
const CATEGORIES = ['SAFETY', 'HARASSMENT', 'VENUE', 'ORGANISATION', 'PAYMENT', 'TECHNICAL', 'OTHER'];
const STATUSES = ['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'];
const URGENT = ['SAFETY', 'HARASSMENT'];

const clean = (s) => String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim();

// What an admin sees: anonymous reports never show who sent them.
function forAdmin(r) {
  return {
    id: r.id, category: r.category, subject: r.subject, details: r.details, location: r.location,
    event: r.event ? { id: r.event.id, title: r.event.title } : null,
    anonymous: r.anonymous, urgent: URGENT.includes(r.category),
    status: r.status, adminNote: r.adminNote, resolvedAt: r.resolvedAt, createdAt: r.createdAt,
    reporter: r.anonymous || !r.user ? null : { name: r.user.name, email: r.user.email, role: r.user.role, department: r.user.department },
  };
}

// What the person who sent it sees.
const forOwner = (r) => ({
  id: r.id, category: r.category, subject: r.subject, details: r.details, location: r.location,
  event: r.event ? { id: r.event.id, title: r.event.title } : null,
  anonymous: r.anonymous, status: r.status, adminNote: r.adminNote, resolvedAt: r.resolvedAt, createdAt: r.createdAt,
});

module.exports = { CATEGORIES, STATUSES, URGENT, clean, forAdmin, forOwner };
