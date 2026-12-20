import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

// Admin: what the campus owns, and the organisers' requests to borrow it.
export default function EquipmentAdmin() {
  const toast = useToast();
  const cat = useFetch('/equipment');
  const req = useFetch('/equipment/requests?status=PENDING');
  const [f, setF] = useState({ name: '', total: 1, description: '' });
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState(0);
  if (cat.loading || req.loading) return <Loader />;

  const reloadAll = () => { cat.reload(); req.reload(); };
  const act = async (key, fn, ok) => {
    setBusy(key);
    try { await fn(); if (ok) toast.success(ok); reloadAll(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(0); }
  };

  return (
    <DashboardShell title="Equipment" subtitle="List what the campus owns. Organisers request items for their event's time slot and you approve or decline. The app never lets two overlapping events get more than you own.">
      <ErrorBox message={cat.error || req.error} />

      <section className="card space-y-3">
        <h2 className="font-semibold text-slate-900">Requests waiting ({req.data?.requests.length || 0})</h2>
        {(req.data?.requests || []).length === 0 && <p className="text-sm text-slate-500">Nothing waiting.</p>}
        {(req.data?.requests || []).map((r) => (
          <div key={r.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
            <p className="text-sm"><b>{r.qty} x {r.equipment.name}</b> for <Link className="text-brand-700 underline" to={`/events/${r.event.id}`}>{r.event.title}</Link> <span className="text-xs text-slate-500">by {r.event.organizer}</span></p>
            <p className="text-xs text-slate-500">{fmtDate(r.event.startsAt)} to {fmtDate(r.event.endsAt)} - <Badge tone={r.free >= r.qty ? 'green' : 'red'}>{r.free} of {r.equipment.total} free then</Badge>{r.note ? ` - "${r.note}"` : ''}</p>
            <div className="flex flex-wrap items-center gap-2">
              <input className="input min-w-[12rem] flex-1" maxLength={200} placeholder="Note to the organiser (optional)" aria-label="Note to the organiser" value={notes[r.id] || ''} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
              <button className="btn-primary btn-sm" disabled={busy === r.id || r.free < r.qty} onClick={() => act(r.id, () => api.patch(`/equipment/bookings/${r.id}/decide`, { action: 'approve', adminNote: notes[r.id] || '' }), 'Approved.')}>Approve</button>
              <button className="btn-outline btn-sm" disabled={busy === r.id} onClick={() => act(r.id, () => api.patch(`/equipment/bookings/${r.id}/decide`, { action: 'decline', adminNote: notes[r.id] || '' }), 'Declined.')}>Decline</button>
            </div>
          </div>
        ))}
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold text-slate-900">Inventory</h2>
        <form className="grid items-end gap-3 sm:grid-cols-[1fr_7rem_1fr_auto]" onSubmit={(e) => { e.preventDefault(); act('new', async () => { await api.post('/equipment', f); setF({ name: '', total: 1, description: '' }); }, 'Added.'); }}>
          <div><label className="label" htmlFor="eq-name">Item</label><input id="eq-name" className="input" required minLength={2} maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Projector" /></div>
          <div><label className="label" htmlFor="eq-total">How many</label><input id="eq-total" type="number" min={1} max={10000} className="input" value={f.total} onChange={(e) => setF({ ...f, total: Number(e.target.value) })} /></div>
          <div><label className="label" htmlFor="eq-desc">Details (optional)</label><input id="eq-desc" className="input" maxLength={200} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          <button className="btn-primary" disabled={busy === 'new'}>Add item</button>
        </form>
        <ul className="divide-y divide-slate-100 text-sm">
          {(cat.data?.items || []).map((it) => (
            <li key={it.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><b>{it.name}</b> <span className="text-slate-500">({it.total} owned)</span> {!it.active && <Badge tone="gray">Hidden</Badge>}{it.description && <span className="ml-2 text-xs text-slate-400">{it.description}</span>}</span>
              <span className="flex gap-2">
                <button className="btn-ghost btn-sm" disabled={busy === it.id} onClick={() => { const n = window.prompt(`How many ${it.name} does the campus own?`, String(it.total)); if (n) act(it.id, () => api.patch(`/equipment/${it.id}`, { total: Number(n) }), 'Updated.'); }}>Change count</button>
                <button className="btn-ghost btn-sm" disabled={busy === it.id} onClick={() => act(it.id, () => api.patch(`/equipment/${it.id}`, { active: !it.active }), it.active ? 'Hidden from organisers.' : 'Visible to organisers.')}>{it.active ? 'Hide' : 'Show'}</button>
              </span>
            </li>
          ))}
        </ul>
        {(cat.data?.items || []).length === 0 && <p className="text-sm text-slate-500">No items yet. Add what the campus owns above.</p>}
      </section>
    </DashboardShell>
  );
}
