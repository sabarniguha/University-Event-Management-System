import { RefreshCw, Sparkles } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';

// "What students said": themes from an event's written comments, for organisers and admins. AI when the campus has it set up, plain counts otherwise.
export default function FeedbackSummary({ eventId }) {
  const { data, loading, error, reload } = useFetch(`/feedback-summary/event/${eventId}`);
  return (
    <section className="card" aria-labelledby="fbsum-title">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="fbsum-title" className="flex items-center gap-2 font-semibold text-slate-900"><Sparkles className="h-5 w-5 text-violet-500" /> What students said</h2>
        <button type="button" className="btn-outline btn-sm" onClick={reload} disabled={loading}><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
      </div>
      {loading && !data ? <p className="text-sm text-slate-500">Reading the comments...</p>
        : error ? <p className="text-sm text-red-600">{error}</p>
        : data && (
          <>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">{data.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
            {data.topics?.length > 0 && data.source === 'basic' && (
              <p className="mt-3 flex flex-wrap gap-2">{data.topics.map((t) => <span key={t.word} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">{t.word} · {t.mentions}</span>)}</p>
            )}
            <p className="mt-3 text-xs text-slate-400">{data.source === 'ai' ? 'Summarised by AI from the written comments below. Names are never sent. Read the comments for the full picture.' : 'A plain summary from the written comments (the AI writer is not set up).'}</p>
          </>
        )}
    </section>
  );
}
