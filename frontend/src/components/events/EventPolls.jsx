import { useEffect, useState } from 'react';
import { BarChart3, Lock, Trash2, Unlock } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// Live polls on an event page. Registered students vote once; organisers create, close and watch results update every few seconds.
export default function EventPolls({ eventId }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/polls/event/${eventId}`);
  const [question, setQuestion] = useState('');
  const [opts, setOpts] = useState(['', '']);
  const [busy, setBusy] = useState(false);
  const anyOpen = (data?.polls || []).some((p) => p.open);

  // Refresh while a poll is open so numbers move live; pauses when the tab is hidden.
  useEffect(() => {
    if (!anyOpen) return undefined;
    const t = setInterval(() => { if (document.visibilityState === 'visible') reload(); }, 6000);
    return () => clearInterval(t);
  }, [anyOpen, reload]);

  if (!data) return null;
  const { polls, canManage, canVote } = data;
  if (polls.length === 0 && !canManage) return null;

  const run = async (fn, okMsg) => { setBusy(true); try { await fn(); if (okMsg) toast.success(okMsg); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); } };
  const create = (e) => {
    e.preventDefault();
    run(async () => { await api.post(`/polls/event/${eventId}`, { question, options: opts.map((o) => o.trim()).filter(Boolean) }); setQuestion(''); setOpts(['', '']); }, 'Poll started. Registered students were notified.');
  };

  return (
    <section className="card" aria-labelledby="polls-title">
      <h2 id="polls-title" className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-900"><BarChart3 className="h-5 w-5" /> Live polls</h2>

      {canManage && (
        <form onSubmit={create} className="mb-4 space-y-2 rounded-xl border border-dashed border-slate-300 p-3">
          <input className="input" placeholder="Ask a question, for example: Which talk should we repeat?" aria-label="Poll question" minLength={3} maxLength={200} required value={question} onChange={(e) => setQuestion(e.target.value)} />
          {opts.map((o, i) => (
            <input key={i} className="input" placeholder={`Option ${i + 1}`} aria-label={`Option ${i + 1}`} maxLength={80} value={o} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} />
          ))}
          <div className="flex flex-wrap gap-2">
            {opts.length < 6 && <button type="button" className="btn-outline btn-sm" onClick={() => setOpts([...opts, ''])}>Add option</button>}
            <button className="btn-primary btn-sm" disabled={busy || !question.trim() || opts.filter((o) => o.trim()).length < 2}>Start poll</button>
          </div>
        </form>
      )}

      {polls.length === 0 ? <p className="text-sm text-slate-500">No polls yet. Start one and students registered for this event can answer from their phones.</p> : (
        <ul className="space-y-4">
          {polls.map((p) => (
            <li key={p.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium text-slate-900">{p.question}</p>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${p.open ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{p.open ? 'Live' : 'Closed'}</span>
              </div>
              <ul className="mt-3 space-y-2">
                {p.options.map((o, i) => {
                  const canPick = p.open && canVote && p.myChoice === null;
                  return (
                    <li key={i}>
                      {canPick ? (
                        <button type="button" disabled={busy} onClick={() => run(() => api.post(`/polls/${p.id}/vote`, { choice: i }), 'Vote recorded')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-sm hover:border-brand-500 hover:bg-brand-50">{o.label}</button>
                      ) : p.showResults ? (
                        <div>
                          <div className="flex justify-between text-sm"><span className={p.myChoice === i ? 'font-semibold text-brand-700' : 'text-slate-700'}>{o.label}{p.myChoice === i && ' (your vote)'}</span><span className="text-slate-500">{o.votes} · {o.percent}%</span></div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${o.percent}%` }} /></div>
                        </div>
                      ) : <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{o.label}</p>}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-xs text-slate-500">
                {p.totalVotes} vote{p.totalVotes === 1 ? '' : 's'}
                {!p.showResults && p.open && ' · results appear after you vote or when the poll closes'}
                {p.open && !canVote && !canManage && ' · only students registered for this event can vote'}
              </p>
              {canManage && (
                <div className="mt-2 flex gap-2">
                  <button className="btn-outline btn-sm inline-flex items-center gap-1" disabled={busy} onClick={() => run(() => api.patch(`/polls/${p.id}`, { open: !p.open }))}>{p.open ? <><Lock className="h-3.5 w-3.5" /> Close poll</> : <><Unlock className="h-3.5 w-3.5" /> Reopen</>}</button>
                  <button className="btn-outline btn-sm inline-flex items-center gap-1" disabled={busy} onClick={() => { if (window.confirm('Delete this poll and its votes?')) run(() => api.delete(`/polls/${p.id}`)); }}><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
