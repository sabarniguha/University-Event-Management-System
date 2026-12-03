import { Link } from 'react-router-dom';
import { Gift } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { fmtDate } from '../../utils/format.js';

// Student profile: prizes won in lucky draws at events. Hidden for other roles.
export default function PrizesWon() {
  const { user } = useAuth();
  const { data } = useFetch(user?.role === 'STUDENT' ? '/draws/mine' : null);
  if (user?.role !== 'STUDENT' || !data) return null;
  const prizes = data.prizes;
  return (
    <section className="card mt-6" aria-labelledby="prizes-title">
      <h2 id="prizes-title" className="mb-3 flex items-center gap-2 font-semibold text-slate-900"><Gift className="h-5 w-5 text-pink-500" /> Prizes I have won {prizes.length > 0 && <span className="text-sm font-normal text-slate-500">({prizes.length})</span>}</h2>
      {prizes.length === 0 ? <p className="text-sm text-slate-500">No prizes yet. Attend events and stay for the lucky draws: you must be marked present to be in the draw.</p> : (
        <ul className="divide-y divide-slate-100">
          {prizes.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span className="font-medium text-slate-900">🎁 {p.prize}</span>
              <span className="text-slate-500"><Link to={`/events/${p.eventId}`} className="text-brand-600 hover:underline">{p.eventTitle}</Link> · {fmtDate(p.wonAt)}</span>
            </li>
          ))}
        </ul>
      )}
      {prizes.length > 0 && <p className="mt-2 text-xs text-slate-400">Show this list to the organiser to collect your prize.</p>}
    </section>
  );
}
