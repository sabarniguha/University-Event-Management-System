import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

// After an event ends: the organiser's write-up and highlights on the event page. Organisers and admins can add or edit it here.
export default function EventRecap({ eventId }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/recaps/event/${eventId}`);
  const [editing, setEditing] = useState(false);
  const [summary, setSummary] = useState('');
  const [lines, setLines] = useState('');
  const [busy, setBusy] = useState(false);
  if (!data || !data.ended) return null;
  const { recap, canEdit } = data;
  if (!recap && !canEdit) return null;

  const open = () => { setSummary(recap?.summary || ''); setLines((recap?.highlights || []).join('\n')); setEditing(true); };
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      await api.put(`/recaps/event/${eventId}`, { summary, highlights: lines.split('\n').map((l) => l.trim()).filter(Boolean) });
      toast.success('Recap saved'); setEditing(false); reload();
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm('Remove this recap?')) return;
    try { await api.delete(`/recaps/event/${eventId}`); reload(); } catch (err) { toast.error(errMsg(err)); }
  };

  return (
    <section className="card" aria-labelledby="recap-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="recap-title" className="flex items-center gap-2 text-lg font-semibold text-slate-900"><Sparkles className="h-5 w-5 text-amber-500" /> Event recap</h2>
        {canEdit && !editing && (
          <span className="flex gap-2"><button className="btn-outline btn-sm" onClick={open}>{recap ? 'Edit recap' : 'Write a recap'}</button>{recap && <button className="btn-outline btn-sm" onClick={remove}>Remove</button>}</span>
        )}
      </div>
      {editing ? (
        <form onSubmit={save} className="space-y-3">
          <label className="block text-sm font-medium text-slate-700">How did it go?
            <textarea className="input mt-1 min-h-[110px]" required minLength={20} maxLength={1500} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="A few sentences about the event, the turnout and what people enjoyed." />
          </label>
          <label className="block text-sm font-medium text-slate-700">Highlights (one per line, up to 5)
            <textarea className="input mt-1 min-h-[80px]" value={lines} onChange={(e) => setLines(e.target.value)} placeholder={'Winners announced\nGuest talk by an alumnus'} />
          </label>
          <div className="flex gap-2"><button className="btn-primary" disabled={busy}>Save recap</button><button type="button" className="btn-outline" onClick={() => setEditing(false)}>Cancel</button></div>
        </form>
      ) : recap ? (
        <>
          <p className="whitespace-pre-line text-slate-700">{recap.summary}</p>
          {recap.highlights.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">{recap.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>}
          <p className="mt-3 text-xs text-slate-500">Written by {recap.author} · {fmtDate(recap.updatedAt)}. Photos from the event are in the gallery below.</p>
        </>
      ) : <p className="text-sm text-slate-500">This event has finished. Add a short recap so students can see how it went.</p>}
    </section>
  );
}
