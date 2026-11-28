// Who co-organises which event. Kept in memory so the many synchronous "may this person manage this event?"
// checks stay synchronous. It is loaded when the server starts, updated at once when someone is added or
// removed, and re-read from the database every minute as a safety net.
const set = new Set();
const key = (eventId, userId) => `${eventId}:${userId}`;

const has = (eventId, userId) => set.has(key(eventId, userId));
const add = (eventId, userId) => { set.add(key(eventId, userId)); };
const remove = (eventId, userId) => { set.delete(key(eventId, userId)); };
const replaceAll = (rows) => { set.clear(); rows.forEach((r) => set.add(key(r.eventId, r.userId))); };

async function load(prisma) {
  replaceAll(await prisma.eventCoOrganizer.findMany({ select: { eventId: true, userId: true } }));
}

let timer = null;
function startRefresh(prisma) {
  if (timer) return;
  const run = () => load(prisma).catch((e) => console.error('[coOrganizers] refresh failed:', e.message));
  run();
  timer = setInterval(run, 60 * 1000);
  timer.unref();
}

module.exports = { has, add, remove, replaceAll, load, startRefresh, size: () => set.size };
