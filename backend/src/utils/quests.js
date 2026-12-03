// Weekly campus quests for students. Worked out from what a student actually did that week (Monday to Sunday, India time);
// nothing is stored, so there is nothing to cheat and nothing to migrate.
const IST = 5.5 * 3600 * 1000;
const DAY = 86400000;

const QUESTS = [
  { key: 'signup', title: 'Sign up', text: 'Register for an event', target: 1, metric: 'registered', link: '/events' },
  { key: 'showup', title: 'Show up', text: 'Attend 2 events', target: 2, metric: 'attended', link: '/student/tickets' },
  { key: 'explorer', title: 'Explorer', text: 'Attend events in 2 different categories', target: 2, metric: 'categories', link: '/events' },
  { key: 'critic', title: 'Critic', text: 'Rate an event you attended', target: 1, metric: 'rated', link: '/student/attendance' },
  { key: 'planner', title: 'Planner', text: 'Save an event for later', target: 1, metric: 'saved', link: '/events' },
];
const GOAL = 3; // quests needed for a week to count toward the streak

// Start (a UTC Date) of the India-time Monday on or before `d`.
function weekStart(d) {
  const local = new Date(new Date(d).getTime() + IST);
  const dow = (local.getUTCDay() + 6) % 7; // Monday = 0
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return new Date(midnight - dow * DAY - IST);
}

// `count` weeks ending with the one that contains `now`, oldest first.
const weeks = (now, count = 4) => {
  const cur = weekStart(now).getTime();
  return Array.from({ length: count }, (_, i) => new Date(cur - (count - 1 - i) * 7 * DAY));
};
const weekIndex = (date, starts) => {
  const t = new Date(date).getTime();
  for (let i = starts.length - 1; i >= 0; i -= 1) if (t >= starts[i].getTime()) return t < starts[i].getTime() + 7 * DAY ? i : -1;
  return -1;
};

// counts: { registered, attended, categories, rated, saved } for one week
function evaluate(counts) {
  const list = QUESTS.map((q) => {
    const have = counts[q.metric] || 0;
    return { key: q.key, title: q.title, text: q.text, link: q.link, target: q.target, have: Math.min(have, q.target), done: have >= q.target };
  });
  return { quests: list, done: list.filter((q) => q.done).length };
}

// Weeks in a row (counting back from the latest finished week, or this one if already won) that reached GOAL.
function streak(doneByWeek) {
  let i = doneByWeek.length - 1;
  if (doneByWeek[i] < GOAL) i -= 1; // the current week may still be in progress
  let n = 0;
  while (i >= 0 && doneByWeek[i] >= GOAL) { n += 1; i -= 1; }
  return n;
}

module.exports = { QUESTS, GOAL, weekStart, weeks, weekIndex, evaluate, streak };
