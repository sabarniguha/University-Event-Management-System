import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import api from '../../services/api.js';
import { fmtDate } from '../../utils/format.js';

// Under the venue field of the event form: warns when another event already uses the same venue at an overlapping time.
// Advisory only; the organiser can still save.
export default function VenueClashWarning({ venue, mode, startsAt, endsAt, excludeId }) {
  const [clashes, setClashes] = useState([]);

  useEffect(() => {
    const s = startsAt ? new Date(startsAt) : null; const e = endsAt ? new Date(endsAt) : null;
    if (mode === 'ONLINE' || !venue || venue.trim().length < 2 || !s || !e || Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || s >= e) { setClashes([]); return undefined; }
    let live = true;
    const t = setTimeout(() => {
      api.get('/event-clash', { params: { venue: venue.trim(), startsAt: s.toISOString(), endsAt: e.toISOString(), mode, ...(excludeId ? { excludeId } : {}) } })
        .then((r) => live && setClashes(r.data.clashes || [])).catch(() => live && setClashes([]));
    }, 600);
    return () => { live = false; clearTimeout(t); };
  }, [venue, mode, startsAt, endsAt, excludeId]);

  if (clashes.length === 0) return null;
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" role="alert">
      <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4" /> This venue may already be booked at that time</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-6 text-xs">
        {clashes.map((c) => <li key={c.id}><b>{c.title}</b> by {c.organizer || 'another organiser'}, {fmtDate(c.startsAt)} to {fmtDate(c.endsAt)}{c.pending ? ' (waiting for approval)' : ''}</li>)}
      </ul>
      <p className="mt-1 text-xs">You can still save, but check with the other organiser or pick a different venue or time.</p>
    </div>
  );
}
