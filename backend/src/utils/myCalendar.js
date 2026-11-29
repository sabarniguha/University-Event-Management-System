// Helpers for the personal calendar: merge kinds per event and flag overlaps.
const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
const overlaps = (a, b) => new Date(a.startsAt) < new Date(b.endsAt) && new Date(b.startsAt) < new Date(a.endsAt);

// Marks an item with `clash: true` when it overlaps another item. Students: any overlapping items (a time conflict).
// Organisers and admins ('venue' mode): only overlapping offline events at the same venue.
function markClashes(items, mode = 'time') {
  const out = items.map((i) => ({ ...i, clash: false }));
  for (let a = 0; a < out.length; a += 1) {
    for (let b = a + 1; b < out.length; b += 1) {
      if (!overlaps(out[a], out[b])) continue;
      if (mode === 'venue') {
        const same = out[a].mode !== 'ONLINE' && out[b].mode !== 'ONLINE' && norm(out[a].venue).length > 1 && norm(out[a].venue) === norm(out[b].venue);
        if (!same) continue;
      }
      out[a].clash = true; out[b].clash = true;
    }
  }
  return out;
}

// A user can have an event in several roles; keep one row, taking the most specific kind.
const RANK = { registered: 5, hosting: 5, 'co-organising': 4, waitlisted: 3, saved: 2, event: 1 };
function mergeKinds(rows) {
  const m = new Map();
  for (const r of rows) {
    const cur = m.get(r.id);
    if (!cur || RANK[r.kind] > RANK[cur.kind]) m.set(r.id, r);
  }
  return [...m.values()].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt) || a.id - b.id);
}

// Accepts YYYY-MM-DD; returns a Date or null.
function parseDay(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return null;
  const d = new Date(`${s}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

module.exports = { markClashes, mergeKinds, overlaps, parseDay };
