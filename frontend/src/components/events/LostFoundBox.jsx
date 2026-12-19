import { useState } from 'react';
import { Search } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { Badge } from '../common/Ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

// Lost and found for one event. Seen only by people with a seat and by the organisers.
export default function LostFoundBox({ eventId }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/lost-found/event/${eventId}`);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!data || !data.allowed || (data.items.length === 0 && data.closedReason)) return null;

  const run = async (fn, ok) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const open = data.items.filter((i) => i.status === 'OPEN');
  const done = data.items.filter((i) => i.status !== 'OPEN');

  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Search className="h-4 w-4 text-brand-600" /> Lost and found</h2>
          <p className="text-xs text-slate-500">Lost something at this event, or found something? Post it here. Only people at the event and the organisers can see this.</p>
        </div>
        {!form && !data.closedReason && (
          <div className="flex gap-2">
            <button className="btn-outline btn-sm" onClick={() => setForm({ kind: 'LOST', title: '', place: '', description: '' })}>I lost something</button>
            <button className="btn-outline btn-sm" onClick={() => setForm({ kind: 'FOUND', title: '', place: '', description: '' })}>I found something</button>
          </div>
        )}
      </div>

      {form && (
        <form className="space-y-3 rounded-lg bg-slate-50 p-3" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post(`/lost-found/event/${eventId}`, form); setForm(null); }, 'Posted.'); }}>
          <p className="text-sm font-medium text-slate-800">{form.kind === 'LOST' ? 'What did you lose?' : 'What did you find?'}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="lf-title">Item</label><input id="lf-title" className="input" required minLength={3} maxLength={80} value={form.title} onChange={set('title')} placeholder="e.g. Blue water bottle" /></div>
            <div><label className="label" htmlFor="lf-place">Where ({form.kind === 'LOST' ? 'last seen' : 'found'})</label><input id="lf-place" className="input" maxLength={100} value={form.place} onChange={set('place')} placeholder="e.g. Hall B, near the stage" /></div>
          </div>
          <div><label className="label" htmlFor="lf-desc">Details (optional)</label><input id="lf-desc" className="input" maxLength={300} value={form.description} onChange={set('description')} placeholder="Colour, brand, anything only the owner would know" /></div>
          <div className="flex justify-end gap-2"><button type="button" className="btn-outline btn-sm" onClick={() => setForm(null)}>Close</button><button className="btn-primary btn-sm" disabled={busy}>Post</button></div>
        </form>
      )}

      {open.length === 0 && !form && <p className="text-sm text-slate-500">Nothing posted right now.</p>}
      {open.map((i) => (
        <div key={i.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-200 p-3">
          <div className="min-w-0">
            <p className="font-medium text-slate-900"><Badge tone={i.kind === 'LOST' ? 'red' : 'green'}>{i.kind === 'LOST' ? 'Lost' : 'Found'}</Badge> {i.title}</p>
            <p className="text-xs text-slate-500">{i.by} - {fmtDate(i.createdAt)}{i.place ? ` - ${i.place}` : ''}</p>
            {i.description && <p className="mt-1 text-sm text-slate-600">{i.description}</p>}
          </div>
          <div className="flex gap-2">
            {!i.mine && <button className="btn-primary btn-sm" disabled={busy} onClick={() => run(() => api.post(`/lost-found/${i.id}/respond`, {}), i.kind === 'LOST' ? 'Sent. They have your name and email.' : 'Sent. They have your name and email.')}>{i.kind === 'LOST' ? 'I found it' : 'That is mine'}</button>}
            {(i.mine || data.canManage) && <button className="btn-outline btn-sm" disabled={busy} onClick={() => run(() => api.patch(`/lost-found/${i.id}/resolve`), 'Marked as sorted.')}>Sorted</button>}
            {(i.mine || data.canManage) && <button className="btn-ghost btn-sm text-red-600" disabled={busy} onClick={() => window.confirm('Remove this post?') && run(() => api.delete(`/lost-found/${i.id}`))}>Remove</button>}
          </div>
        </div>
      ))}
      {done.length > 0 && <p className="text-xs text-slate-400">{done.length} item{done.length === 1 ? '' : 's'} already sorted.</p>}
    </section>
  );
}
