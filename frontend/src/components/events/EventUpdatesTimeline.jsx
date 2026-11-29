import { Megaphone } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { fmtDate } from '../../utils/format.js';

// Latest updates the organiser or an admin sent about this event, newest first. Hidden when there are none.
export default function EventUpdatesTimeline({ eventId }) {
  const { data } = useFetch(`/event-updates/event/${eventId}`);
  const items = data?.updates || [];
  if (items.length === 0) return null;
  return (
    <section className="card" aria-labelledby="updates-title">
      <h2 id="updates-title" className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-900"><Megaphone className="h-5 w-5" /> Latest updates</h2>
      <ol className="relative space-y-4 border-l-2 border-brand-200 pl-5">
        {items.map((u) => (
          <li key={u.id} className="relative">
            <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-brand-500 ring-4 ring-white" aria-hidden="true" />
            <p className="font-medium text-slate-900">{u.subject}</p>
            <p className="whitespace-pre-line text-sm text-slate-700">{u.message}</p>
            <p className="mt-0.5 text-xs text-slate-500">{u.author} · {fmtDate(u.createdAt)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
