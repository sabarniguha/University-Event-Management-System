import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

const TONE = { PENDING: 'yellow', APPROVED: 'green', DECLINED: 'red', CANCELLED: 'gray' };

// Organiser: borrow campus equipment for this event's time slot. The admin approves each request.
export default function EventEquipment() {
  const { id } = useParams();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(`/equipment/event/${id}`);
  const [qty, setQty] = useState({});
  const [busy, setBusy] = useState(0);
  if (loading || !data) return <Loader />;

  const run = async (key, fn, ok) => {
    setBusy(key);
    try { await fn(); toast.success(ok); await reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(0); }
  };

  return (
    <DashboardShell title={`Equipment: ${data.event.title}`} subtitle={`For ${fmtDate(data.event.startsAt)} to ${fmtDate(data.event.endsAt)}. "Free" is what is not already promised to another event in that slot.`}
      actions={<Link to={`/organizer/events/${id}/registrations`} className="btn-outline">Back to event</Link>}>
      <ErrorBox message={error} />
      {data.items.length === 0 && <p className="text-sm text-slate-500">The admin has not listed any equipment yet.</p>}
      <ul className="space-y-3">
        {data.items.map((it) => {
          const b = it.booking;
          const active = b && ['PENDING', 'APPROVED'].includes(b.status);
          return (
            <li key={it.id} className="card flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{it.name} <span className="text-xs font-normal text-slate-400">{it.free} free of {it.total}</span></p>
                {it.description && <p className="text-xs text-slate-500">{it.description}</p>}
                {b && <p className="mt-1 text-sm text-slate-700">{b.qty} requested <Badge tone={TONE[b.status]}>{b.status}</Badge>{b.adminNote ? <span className="ml-2 text-xs text-slate-500">"{b.adminNote}"</span> : null}</p>}
              </div>
              <div className="flex items-center gap-2">
                {!active && (
                  <>
                    <input type="number" min={1} max={it.total} className="input w-20" aria-label={`How many ${it.name}`} value={qty[it.id] ?? 1} onChange={(e) => setQty({ ...qty, [it.id]: Number(e.target.value) })} />
                    <button className="btn-primary btn-sm" disabled={busy === it.id || it.free === 0} onClick={() => run(it.id, () => api.post(`/equipment/event/${id}`, { equipmentId: it.id, qty: qty[it.id] ?? 1 }), 'Requested. The admin has been told.')}>{it.free === 0 ? 'None free' : 'Request'}</button>
                  </>
                )}
                {active && <button className="btn-outline btn-sm" disabled={busy === it.id} onClick={() => run(it.id, () => api.delete(`/equipment/bookings/${b.id}`), 'Cancelled.')}>{b.status === 'APPROVED' ? 'Give back' : 'Withdraw'}</button>}
              </div>
            </li>
          );
        })}
      </ul>
    </DashboardShell>
  );
}
