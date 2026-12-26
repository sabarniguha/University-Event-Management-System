import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import QrCode from '../QrCode.jsx';
import { Badge } from '../common/Ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// Bring a guest from outside the college, when the organiser allows it. Guests do not take a seat.
export default function GuestPassBox({ eventId }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/guests/event/${eventId}`);
  const [f, setF] = useState({ guestName: '', guestContact: '' });
  const [busy, setBusy] = useState(false);
  if (!data || !data.enabled || (!data.canAdd && data.passes.length === 0)) return null;
  const run = async (fn, ok) => { setBusy(true); try { await fn(); toast.success(ok); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); } };
  const full = data.passes.length >= data.perStudent;

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="flex items-center gap-2 font-semibold text-slate-900"><UserPlus className="h-4 w-4 text-brand-600" /> Bring a guest</h2>
        <p className="text-xs text-slate-500">You can bring up to {data.perStudent} guest{data.perStudent === 1 ? '' : 's'} from outside the college. Show the guest pass at the entrance.</p>
      </div>
      {data.passes.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 p-3">
          <QrCode value={p.code} size={96} />
          <div className="text-sm"><p className="font-semibold text-slate-900">{p.guestName}</p><p className="font-mono text-xs tracking-wider text-slate-600">{p.code}</p><Badge tone={p.status === 'CHECKED_IN' ? 'green' : 'yellow'}>{p.status === 'CHECKED_IN' ? 'Checked in' : 'Ready'}</Badge></div>
          {p.status === 'ISSUED' && <button className="btn-ghost btn-sm ml-auto text-red-600" disabled={busy} onClick={() => run(() => api.delete(`/guests/${p.id}`), 'Guest pass cancelled.')}>Cancel</button>}
        </div>
      ))}
      {data.canAdd && !full && (
        <form className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post(`/guests/event/${eventId}`, f); setF({ guestName: '', guestContact: '' }); }, 'Guest pass created.'); }}>
          <input aria-label="Guest name" required minLength={2} maxLength={60} className="input" placeholder="Guest's name" value={f.guestName} onChange={(e) => setF({ ...f, guestName: e.target.value })} />
          <input aria-label="Guest phone or email (optional)" maxLength={60} className="input" placeholder="Phone or email (optional)" value={f.guestContact} onChange={(e) => setF({ ...f, guestContact: e.target.value })} />
          <button className="btn-primary" disabled={busy}>Add guest</button>
        </form>
      )}
    </section>
  );
}
