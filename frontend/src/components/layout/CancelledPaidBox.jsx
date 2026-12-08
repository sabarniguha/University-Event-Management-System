import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { ConfirmDialog } from '../common/Ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// Admin Payments page: money still held for students who cancelled their seat, with one-click refund per event.
export default function CancelledPaidBox({ onDone }) {
  const toast = useToast();
  const { data, reload } = useFetch('/refund-bulk/cancelled-paid');
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!data || data.events.length === 0) return null;

  const run = async () => {
    setBusy(true);
    try {
      const { data: r } = await api.post(`/refund-bulk/event/${target.eventId}`);
      toast.success(`${r.refunded} refunded${r.failed ? `, ${r.failed} failed (see Needs refund below)` : ''}.`);
      setTarget(null); reload(); onDone && onDone();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Undo2 className="h-4 w-4" /> Cancelled but still paid</h2>
      <p className="mt-1 text-sm text-slate-600">These students cancelled their seat and their money has not been refunded. Refund them all for an event in one click.</p>
      <ul className="mt-3 space-y-2">
        {data.events.map((e) => (
          <li key={e.eventId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span><b>{e.title}</b> &middot; {e.count} payment{e.count === 1 ? '' : 's'} &middot; ₹{(e.amount / 100).toLocaleString('en-IN')}</span>
            <button className="btn-primary btn-sm" disabled={!data.enabled} onClick={() => setTarget(e)}>Refund all</button>
          </li>
        ))}
      </ul>
      <ConfirmDialog open={Boolean(target)} onClose={() => setTarget(null)} busy={busy} title="Refund everyone for this event?"
        message={target ? `${target.count} payment(s) totalling ₹${(target.amount / 100).toLocaleString('en-IN')} for "${target.title}" will be refunded through Razorpay. This cannot be undone.` : ''}
        confirmLabel="Refund all" onConfirm={run} />
    </section>
  );
}
