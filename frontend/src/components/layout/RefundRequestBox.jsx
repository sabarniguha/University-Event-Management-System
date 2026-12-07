import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { Badge } from '../common/Ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

const TONE = { PENDING: 'yellow', APPROVED: 'blue', REFUNDED: 'green', DECLINED: 'red' };
export const REQUEST_TEXT = { PENDING: 'Waiting for a decision', APPROVED: 'Approved, refund on its way', REFUNDED: 'Refunded', DECLINED: 'Declined' };

// On My Payments: ask for a refund on events that allow it, and follow the requests already sent.
export default function RefundRequestBox() {
  const toast = useToast();
  const { data, reload } = useFetch('/refund-requests/mine');
  const [open, setOpen] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  if (!data || (data.eligible.length === 0 && data.requests.length === 0)) return null;

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/refund-requests', { paymentId: open, reason });
      toast.success('Refund request sent. You will be notified of the decision.');
      setOpen(null); setReason(''); reload();
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <section className="mt-6">
      <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold text-slate-900"><Undo2 className="h-5 w-5" /> Refunds</h2>
      {data.eligible.length > 0 && (
        <div className="card mb-3 p-4">
          <p className="mb-2 text-sm text-slate-600">These events accept refund requests. The organiser or an admin will review yours, and if approved your seat is released.</p>
          <ul className="space-y-2">
            {data.eligible.map((p) => (
              <li key={p.paymentId}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span><b>{p.event.title}</b> &middot; ₹{p.amount.toLocaleString('en-IN')}</span>
                  <button className="btn-outline btn-sm" onClick={() => { setOpen(open === p.paymentId ? null : p.paymentId); setReason(''); }}>{open === p.paymentId ? 'Close' : 'Request refund'}</button>
                </div>
                {open === p.paymentId && (
                  <form onSubmit={send} className="mt-2 space-y-2">
                    <label className="label" htmlFor={`rr-${p.paymentId}`}>Why do you need a refund?</label>
                    <textarea id={`rr-${p.paymentId}`} className="input" rows={3} maxLength={500} required minLength={5} value={reason} onChange={(e) => setReason(e.target.value)} />
                    <button className="btn-primary" disabled={busy}>{busy ? 'Sending...' : 'Send request'}</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="space-y-2">
        {data.requests.map((r) => (
          <div key={r.id} className="card p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span><b>{r.event?.title}</b> &middot; ₹{r.amount.toLocaleString('en-IN')} &middot; asked {fmtDate(r.createdAt)}</span>
              <Badge tone={TONE[r.status]}>{REQUEST_TEXT[r.status]}</Badge>
            </div>
            <p className="mt-1 text-slate-600">Your reason: {r.reason}</p>
            {r.decisionNote && <p className="mt-1 text-slate-800"><span className="font-medium">Reply: </span>{r.decisionNote}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
