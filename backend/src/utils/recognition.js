// Badges for organisers and admins, worked out from real records (nothing is stored or faked).
// Students already have their own badges in utils/rewards.js.
const ORGANIZER_BADGES = [
  { key: 'first-event', name: 'First Event', description: 'Host your first finished event', test: (s) => s.events >= 1 },
  { key: 'seasoned-host', name: 'Seasoned Host', description: 'Host 5 finished events', test: (s) => s.events >= 5 },
  { key: 'veteran-host', name: 'Veteran Host', description: 'Host 15 finished events', test: (s) => s.events >= 15 },
  { key: 'crowd-puller', name: 'Crowd Puller', description: 'Welcome 100 attendees in total', test: (s) => s.attendees >= 100 },
  { key: 'fan-favourite', name: 'Fan Favourite', description: 'Average rating of 4.5 or more from at least 5 ratings', test: (s) => s.ratings >= 5 && s.avgRating >= 4.5 },
  { key: 'all-rounder', name: 'All-rounder', description: 'Host events in 3 different categories', test: (s) => s.categories >= 3 },
];

const ADMIN_BADGES = [
  { key: 'first-approval', name: 'First Approval', description: 'Review your first event', test: (s) => s.reviewed >= 1 },
  { key: 'gatekeeper', name: 'Gatekeeper', description: 'Review 25 events', test: (s) => s.reviewed >= 25 },
  { key: 'steady-hand', name: 'Steady Hand', description: 'Review 100 events', test: (s) => s.reviewed >= 100 },
  { key: 'town-crier', name: 'Town Crier', description: 'Publish 5 announcements', test: (s) => s.announcements >= 5 },
  { key: 'organiser-mentor', name: 'Organiser Mentor', description: 'Review organiser applications', test: (s) => s.organizerReviews >= 1 },
];

const emptyOrganizer = () => ({ events: 0, attendees: 0, ratings: 0, avgRating: 0, categories: 0 });
const emptyAdmin = () => ({ reviewed: 0, announcements: 0, organizerReviews: 0 });

const evaluate = (list, stats) => list.map((b) => ({ key: b.key, name: b.name, description: b.description, earned: Boolean(b.test(stats)) }));

// Simple activity score used to order "most active" lists: attending counts most, then feedback, then teams.
const activityScore = (s) => s.attended * 10 + s.feedback * 5 + s.teams * 3;

module.exports = { ORGANIZER_BADGES, ADMIN_BADGES, emptyOrganizer, emptyAdmin, evaluate, activityScore };
