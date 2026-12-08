const { shortName } = require('./rewards');

const STATUSES = ['OPEN', 'PLANNED', 'DONE', 'DECLINED'];
const clean = (s) => String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim();

// What every reader sees. Authors appear by short name only; the viewer's own ideas and votes are flagged.
function shape(idea, viewerId, votedIds) {
  return {
    id: idea.id, title: idea.title, description: idea.description, category: idea.category,
    status: idea.status, responseNote: idea.responseNote, createdAt: idea.createdAt,
    votes: idea._count ? idea._count.votes : 0,
    voted: votedIds ? votedIds.has(idea.id) : false,
    mine: idea.userId === viewerId,
    author: idea.user ? shortName(idea.user.name) : null,
    event: idea.event ? { id: idea.event.id, title: idea.event.title } : null,
  };
}

// Most wanted first (open ideas ahead of closed ones), newest breaking ties.
const byDemand = (a, b) => (Number(b.status === 'OPEN') - Number(a.status === 'OPEN')) || (b.votes - a.votes) || (new Date(b.createdAt) - new Date(a.createdAt));

module.exports = { STATUSES, clean, shape, byDemand };
