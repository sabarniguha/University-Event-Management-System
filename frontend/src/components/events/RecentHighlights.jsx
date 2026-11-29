import { Link } from 'react-router-dom';
import { Sparkles, Star, Users } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { mediaUrl } from '../../services/api.js';
import { fmtDate } from '../../utils/format.js';
import { gradientFor } from './EventCard.jsx';

// Home page: how recent events went. Hidden until at least one organiser has written a recap.
export default function RecentHighlights() {
  const { data } = useFetch('/recaps/recent');
  const items = data?.recaps || [];
  if (items.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6" aria-labelledby="highlights-title">
      <h2 id="highlights-title" className="mb-4 flex items-center gap-2 text-2xl font-bold text-slate-900"><Sparkles className="h-6 w-6 text-amber-500" /> Recent highlights</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((r) => (
          <Link key={r.eventId} to={`/events/${r.eventId}`} className="card group flex flex-col overflow-hidden !p-0 transition hover:-translate-y-1 hover:shadow-lift">
            {r.cover
              ? <img src={mediaUrl(r.cover)} alt="" className="h-36 w-full object-cover" loading="lazy" />
              : <div className={`flex h-36 items-center justify-center bg-gradient-to-br ${gradientFor({ id: r.eventId })} text-5xl font-bold text-white/70`}>{r.title.charAt(0)}</div>}
            <div className="flex flex-1 flex-col p-4">
              <span className="text-xs font-semibold uppercase tracking-wide text-brand-600">{r.category} · {fmtDate(r.endedAt)}</span>
              <h3 className="mt-1 font-semibold text-slate-900">{r.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{r.summary}</p>
              <p className="mt-auto flex gap-4 pt-3 text-xs text-slate-500">
                {r.attended > 0 && <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {r.attended} attended</span>}
                {r.rating && <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 text-amber-500" /> {r.rating}</span>}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
