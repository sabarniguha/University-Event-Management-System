import { useState } from 'react';
import { BookOpen, ExternalLink, Trash2 } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

const KINDS = [['SLIDES', 'Slides'], ['NOTES', 'Notes'], ['VIDEO', 'Recording'], ['FORM', 'Form'], ['LINK', 'Other link']];
const LABEL = Object.fromEntries(KINDS);

// Slides, notes, recordings and forms shared by the organiser. Only people with a seat (and the organisers) see this.
export default function MaterialsBox({ eventId }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/materials/event/${eventId}`);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!data || !data.allowed || (data.items.length === 0 && !data.canManage)) return null;

  const run = async (fn, ok) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-slate-900"><BookOpen className="h-4 w-4 text-brand-600" /> Materials</h2>
          <p className="text-xs text-slate-500">{data.canManage ? 'Share slides, notes, recordings or forms. Only students with a confirmed seat can see them.' : 'Shared by the organiser for people who registered.'}</p>
        </div>
        {data.canManage && !form && <button className="btn-outline btn-sm" onClick={() => setForm({ title: '', url: '', kind: 'SLIDES', note: '' })}>Add material</button>}
      </div>

      {form && (
        <form className="space-y-3 rounded-lg bg-slate-50 p-3" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post(`/materials/event/${eventId}`, form); setForm(null); }, 'Added. Students with a seat were told.'); }}>
          <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
            <div><label className="label" htmlFor="mt-title">Title</label><input id="mt-title" className="input" required minLength={2} maxLength={100} value={form.title} onChange={set('title')} placeholder="e.g. Day 1 slides" /></div>
            <div><label className="label" htmlFor="mt-kind">Type</label><select id="mt-kind" className="input" value={form.kind} onChange={set('kind')}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          </div>
          <div><label className="label" htmlFor="mt-url">Link</label><input id="mt-url" type="url" required className="input" value={form.url} onChange={set('url')} placeholder="https://drive.google.com/..." /></div>
          <div><label className="label" htmlFor="mt-note">Note (optional)</label><input id="mt-note" className="input" maxLength={200} value={form.note} onChange={set('note')} /></div>
          <p className="text-xs text-slate-500">Tip: in Google Drive, set sharing to "Anyone with the link" so students can open it.</p>
          <div className="flex justify-end gap-2"><button type="button" className="btn-outline btn-sm" onClick={() => setForm(null)}>Close</button><button className="btn-primary btn-sm" disabled={busy}>Add</button></div>
        </form>
      )}

      {data.items.length === 0 && <p className="text-sm text-slate-500">Nothing shared yet.</p>}
      <ul className="divide-y divide-slate-100">
        {data.items.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <div className="min-w-0">
              <a href={m.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">{m.title} <ExternalLink className="h-3 w-3" /></a>
              <p className="text-xs text-slate-500">{LABEL[m.kind] || 'Link'} - {fmtDate(m.createdAt)}{m.note ? ` - ${m.note}` : ''}</p>
            </div>
            {data.canManage && <button className="btn-ghost btn-sm text-red-600" disabled={busy} onClick={() => window.confirm('Remove this material?') && run(() => api.delete(`/materials/${m.id}`))} aria-label={`Remove ${m.title}`}><Trash2 className="h-4 w-4" /></button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
