const { toMin, tzOffsetMin } = require('./timetable');

// Quiet hours (pure helper): is it inside the person's "do not buzz me" window right now, in campus time?
// The window may cross midnight, e.g. 23:00 to 07:00. Both ends must be set and different.
function inQuietHours(prefs, now = new Date()) {
  const from = toMin(prefs && prefs.quietFrom); const to = toMin(prefs && prefs.quietTo);
  if (from === null || to === null || from === to) return false;
  const local = ((Math.floor(now.getTime() / 60000) + tzOffsetMin(now)) % 1440 + 1440) % 1440;
  return from < to ? local >= from && local < to : local >= from || local < to;
}

module.exports = { inQuietHours };
