import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch.js';
import { fmtDate } from '../../utils/format.js';

// On My events: events owned by someone else that this organiser was added to as a co-organiser. Hidden when there are none.
export default function CoOrganizingList() {
  const { data } = useFetch('/co-organisers/mine');
  if (!data || data.events.length === 0) return null;
  return (
    <section className="card mt-6">
      <h2 className="font-semibold text-slate-900">Events I co-organise</h2>
      <ul className="mt-2 divide-y divide-slate-100 text-sm">
        {data.events.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="min-w-0"><span className="font-medium">{e.title}</span> <span className="text-xs text-slate-400">by {e.owner}, {fmtDate(e.startsAt)}, {e.venue}</span></span>
            <span className="flex gap-2"><Link to={`/organizer/events/${e.id}/registrations`} className="btn-outline btn-sm">Registrations</Link><Link to={`/organizer/events/${e.id}/attendance`} className="btn-primary btn-sm">Attendance</Link></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
