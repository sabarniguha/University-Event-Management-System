// Builds the weekly "what's on this week" digest for one person. Pure: no database, easy to test.
const fmt = (d) => new Date(d).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

// events: [{ id, title, category, startsAt, venue, mode }] in the next 7 days, soonest first
// mineIds: Set of event ids this person is registered for
function buildDigest({ events, mineIds, name }) {
  const mine = events.filter((e) => mineIds.has(e.id));
  const others = events.filter((e) => !mineIds.has(e.id));
  const place = (e) => (e.mode === 'ONLINE' ? 'online' : e.venue || 'venue to be announced');
  const line = (e) => `- ${e.title} (${e.category}), ${fmt(e.startsAt)}, ${place(e)}`;

  if (events.length === 0) {
    return { title: 'Your week on campus', message: 'No events are scheduled for the next 7 days yet. Check back soon.', text: `Hi ${name},\n\nNo events are scheduled for the next 7 days yet. We will let you know when something new comes up.` };
  }
  const headline = mine.length > 0
    ? `${mine.length} event${mine.length === 1 ? '' : 's'} you registered for, and ${others.length} more on campus.`
    : `${events.length} event${events.length === 1 ? '' : 's'} on campus this week. Nothing registered yet.`;
  const highlight = (mine[0] || others[0]);
  const message = `${headline} Next up: ${highlight.title}, ${fmt(highlight.startsAt)}.`.slice(0, 280);

  const parts = [`Hi ${name},`, '', `Here is your week on campus: ${headline}`];
  if (mine.length) parts.push('', 'YOUR EVENTS', ...mine.slice(0, 10).map(line));
  if (others.length) parts.push('', mine.length ? 'ALSO HAPPENING' : 'COMING UP', ...others.slice(0, 8).map(line));
  if (others.length > 8) parts.push(`...and ${others.length - 8} more.`);
  return { title: 'Your week on campus', message, text: parts.join('\n') };
}

module.exports = { buildDigest };
