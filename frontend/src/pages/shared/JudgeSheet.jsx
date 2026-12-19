import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { errMsg } from '../../utils/format.js';

function Entry({ entry, criteria, open, eventId, onSaved }) {
  const toast = useToast();
  const [vals, setVals] = useState(() => Object.fromEntries(criteria.map((c) => [c.id, entry.scores[c.id] ?? ''])));
  const [busy, setBusy] = useState(false);
  const filled = criteria.every((c) => vals[c.id] !== '' && vals[c.id] !== undefined);
  const save = async () => {
    setBusy(true);
    try {
      const scores = Object.fromEntries(criteria.filter((c) => vals[c.id] !== '').map((c) => [c.id, Number(vals[c.id])]));
      await api.put(`/judging/event/${eventId}/score`, { entryKey: entry.key, scores });
      toast.success(`Saved: ${entry.label}`); onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="font-medium text-slate-900">{entry.label}</p>{entry.members.length > 0 && <p className="text-xs text-slate-500">{entry.members.join(', ')}</p>}</div>
        {entry.conflict ? <Badge tone="gray">Your own entry</Badge> : entry.complete ? <Badge tone="green"><CheckCircle2 className="mr-1 inline h-3 w-3" />Scored</Badge> : <Badge tone="yellow">To score</Badge>}
      </div>
      {!entry.conflict && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {criteria.map((c) => (
              <div key={c.id}><label className="label" htmlFor={`s${entry.key}${c.id}`}>{c.name} (0 to {c.maxScore})</label>
                <input id={`s${entry.key}${c.id}`} type="number" inputMode="numeric" min={0} max={c.maxScore} className="input" disabled={!open} value={vals[c.id]} onChange={(e) => setVals({ ...vals, [c.id]: e.target.value === '' ? '' : Math.min(c.maxScore, Math.max(0, Math.round(Number(e.target.value)))) })} /></div>
            ))}
          </div>
          {open && <div><button className="btn-primary btn-sm" disabled={busy || !filled} onClick={save}>{entry.complete ? 'Update score' : 'Save score'}</button></div>}
        </>
      )}
    </div>
  );
}

// A judge scores every entry of one event.
export default function JudgeSheet() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(`/judging/event/${id}/sheet`);
  if (loading) return <Loader />;
  const open = data?.status === 'OPEN';
  const done = data ? data.entries.filter((e) => e.complete).length : 0;
  const todo = data ? data.entries.filter((e) => !e.conflict).length : 0;
  return (
    <DashboardShell title={`Score: ${data?.event?.title || ''}`} subtitle={open ? `${done} of ${todo} scored. Your marks are saved entry by entry and you can change them while scoring is open.` : 'Scoring is not open right now.'}
      actions={<Link to="/judging" className="btn-outline">Back</Link>}>
      <ErrorBox message={error} />
      {data && data.entries.length === 0 && <p className="text-sm text-slate-500">There is nobody to score yet.</p>}
      {data && data.entries.map((e) => <Entry key={`${e.key}-${e.complete}`} entry={e} criteria={data.criteria} open={open} eventId={id} onSaved={reload} />)}
    </DashboardShell>
  );
}
