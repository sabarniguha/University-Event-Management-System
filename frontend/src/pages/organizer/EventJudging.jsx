import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Plus, Trash2, UserPlus, X } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { errMsg } from '../../utils/format.js';

const PRESET = [{ name: 'Idea', maxScore: 10, weight: 3 }, { name: 'Execution', maxScore: 10, weight: 4 }, { name: 'Presentation', maxScore: 10, weight: 3 }];
const TONE = { SETUP: 'gray', OPEN: 'yellow', PUBLISHED: 'green' };
const WORDS = { SETUP: 'Setting up', OPEN: 'Scoring open', PUBLISHED: 'Results published' };

// Organiser: scoring criteria, judges, open scoring, live leaderboard, publish results.
export default function EventJudging() {
  const { id } = useParams();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(`/judging/event/${id}/setup`);
  const [rows, setRows] = useState(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (data && rows === null) setRows(data.criteria.length ? data.criteria.map((c) => ({ ...c })) : PRESET.map((c) => ({ ...c }))); }, [data, rows]);

  const act = async (fn, ok) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); await reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  if (loading || !data || rows === null) return <Loader />;

  const locked = data.hasScores;
  const set = (i, k, v) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const totalWeight = rows.reduce((s, r) => s + (Number(r.weight) || 0), 0);

  return (
    <DashboardShell title={`Judging: ${data.event.title}`} subtitle={data.event.teamEvent ? 'Teams are scored by your judges.' : 'Registered students are scored by your judges.'}
      actions={<Link to={`/organizer/events/${id}/registrations`} className="btn-outline">Back to event</Link>}>
      <ErrorBox message={error} />
      <div className="card flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">Status: <Badge tone={TONE[data.status]}>{WORDS[data.status]}</Badge> <span className="text-slate-500">{data.entriesCount} {data.event.teamEvent ? 'teams' : 'participants'} to score</span></p>
        <div className="flex flex-wrap gap-2">
          {data.status === 'SETUP' && <button className="btn-primary btn-sm" disabled={busy} onClick={() => act(() => api.patch(`/judging/event/${id}/status`, { status: 'OPEN' }), 'Scoring is open. Judges were notified.')}>Open scoring</button>}
          {data.status === 'OPEN' && <button className="btn-primary btn-sm" disabled={busy} onClick={() => act(() => api.patch(`/judging/event/${id}/status`, { status: 'PUBLISHED' }), 'Results published. Participants were notified.')}>Publish results</button>}
          {data.status === 'PUBLISHED' && <button className="btn-outline btn-sm" disabled={busy} onClick={() => act(() => api.patch(`/judging/event/${id}/status`, { status: 'OPEN' }), 'Results hidden again. Scoring is open.')}>Hide results</button>}
        </div>
      </div>

      <section className="card space-y-3">
        <h2 className="font-semibold text-slate-900">1. Scoring criteria</h2>
        <p className="text-xs text-slate-500">Each judge marks every entry out of the top score on each criterion. A higher weight counts for more. {locked ? 'Judges have started scoring, so the criteria are locked.' : ''}</p>
        {rows.map((r, i) => (
          <div key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_7rem_7rem_2.5rem]">
            <div><label className="label" htmlFor={`cn${i}`}>Criterion</label><input id={`cn${i}`} className="input" disabled={locked} maxLength={60} value={r.name} onChange={(e) => set(i, 'name', e.target.value)} /></div>
            <div><label className="label" htmlFor={`cm${i}`}>Top score</label><input id={`cm${i}`} type="number" min={1} max={100} className="input" disabled={locked} value={r.maxScore} onChange={(e) => set(i, 'maxScore', Number(e.target.value))} /></div>
            <div><label className="label" htmlFor={`cw${i}`}>Weight</label><input id={`cw${i}`} type="number" min={1} max={10} className="input" disabled={locked} value={r.weight} onChange={(e) => set(i, 'weight', Number(e.target.value))} /></div>
            <button className="btn-ghost btn-sm text-red-600" disabled={locked || rows.length <= 1} onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label={`Remove ${r.name}`}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        {!locked && (
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn-outline btn-sm" disabled={rows.length >= 8} onClick={() => setRows([...rows, { name: '', maxScore: 10, weight: 1 }])}><Plus className="h-4 w-4" /> Add criterion</button>
            <button className="btn-primary btn-sm" disabled={busy} onClick={() => act(() => api.put(`/judging/event/${id}/criteria`, { criteria: rows }), 'Criteria saved.')}>Save criteria</button>
            <span className="text-xs text-slate-500">{rows.map((r) => `${r.name || '?'} ${Math.round(((Number(r.weight) || 0) / (totalWeight || 1)) * 100)}%`).join(', ')}</span>
          </div>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold text-slate-900">2. Judges</h2>
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); act(async () => { await api.post(`/judging/event/${id}/judges`, { email }); setEmail(''); }, 'Judge added and notified.'); }}>
          <div className="min-w-[16rem] flex-1"><label className="label" htmlFor="jemail">Judge's email (they need an account)</label><input id="jemail" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="judge@college.edu" /></div>
          <button className="btn-primary" disabled={busy}><UserPlus className="h-4 w-4" /> Add judge</button>
        </form>
        {data.judges.length === 0 ? <p className="text-sm text-slate-500">No judges yet.</p> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {data.judges.map((j) => {
              const p = data.progress.find((x) => x.userId === j.userId);
              return (
                <li key={j.userId} className="flex items-center justify-between gap-3 py-2">
                  <span><b>{j.name}</b> <span className="text-xs text-slate-400">{j.email}</span></span>
                  <span className="flex items-center gap-3 text-xs text-slate-500">{p ? `${p.done} of ${p.total} scored` : ''}
                    <button className="btn-ghost btn-sm text-red-600" onClick={() => window.confirm(`Remove ${j.name}? Their scores are deleted too.`) && act(() => api.delete(`/judging/event/${id}/judges/${j.userId}`))} aria-label={`Remove ${j.name}`}><X className="h-4 w-4" /></button></span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card space-y-2">
        <h2 className="font-semibold text-slate-900">3. Live leaderboard <span className="text-xs font-normal text-slate-400">(only you see this until you publish)</span></h2>
        <p className="text-xs text-slate-500">Each entry's score is the average of the judges' weighted percentages. With 5 or more judges, the highest and lowest are dropped.</p>
        {data.leaderboard.length === 0 ? <p className="text-sm text-slate-500">Nothing to score yet.</p> : (
          <ol className="divide-y divide-slate-100 text-sm">
            {data.leaderboard.map((r) => (
              <li key={r.key} className="flex items-center justify-between gap-3 py-2">
                <span><b className="mr-2 inline-block w-6 text-slate-400">{r.rank ?? '-'}</b>{r.label}{r.members.length > 0 && <span className="ml-2 text-xs text-slate-400">{r.members.join(', ')}</span>}</span>
                <span className="text-slate-700">{r.percent === null ? <span className="text-xs text-slate-400">not scored yet</span> : `${r.percent}%`} <span className="text-xs text-slate-400">{r.judges ? `${r.judges} judge${r.judges === 1 ? '' : 's'}` : ''}</span></span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </DashboardShell>
  );
}
