import { Trophy } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';

const MEDAL = { 1: '1st', 2: '2nd', 3: '3rd' };

// Published results of a judged event (nothing is shown until the organiser publishes).
export default function JudgingResults({ eventId }) {
  const { data } = useFetch(`/judging/event/${eventId}/results`);
  if (!data || !data.published || data.leaderboard.length === 0) return null;
  return (
    <section className="card space-y-3">
      <div>
        <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Trophy className="h-4 w-4 text-amber-500" /> Results</h2>
        <p className="text-xs text-slate-500">Judged on {data.criteria.map((c) => c.name).join(', ')}.</p>
      </div>
      <ol className="divide-y divide-slate-100 text-sm">
        {data.leaderboard.map((r) => (
          <li key={r.key} className="flex items-center justify-between gap-3 py-2">
            <span><b className={`mr-2 inline-block w-8 ${r.rank <= 3 ? 'text-amber-600' : 'text-slate-400'}`}>{MEDAL[r.rank] || r.rank}</b>{r.label}{r.members.length > 0 && <span className="ml-2 text-xs text-slate-400">{r.members.join(', ')}</span>}</span>
            <span className="font-medium text-slate-700">{r.percent}%</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
