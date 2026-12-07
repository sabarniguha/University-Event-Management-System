import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, EmptyState, ErrorBox, Tabs } from '../../components/common/Ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';
import { REQUEST_TEXT } from '../../components/layout/RefundRequestBox.jsx';

const TONE = { PENDING: 'yellow', APPROVED: 'blue', REFUNDED: 'green', DECLINED: 'red' };

function Row({ r, isAdmin, onDone }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const decide = async (decision) => {
    setBusy(true);
    try {
      const { data } = await api.patch(`/refund-requests/${r.id}`, { decision, note });
      toast.success(decision === 'DECLINE' ? 'Declined. The student was told.' : data.refund === 'REFUNDED' ? 'Approved and refunded through Razorpay.' : isAdmin ? 'Approved. Send the money from Payments (Needs refund).' : 'Approved. The admins were asked to send the money.');
      onDone();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-slate-900">{r.event?.title} &middot; ₹{r.amount.toLocaleString('en-IN')}</p>
        <Badge tone={TONE[r.status]}>{REQUEST_TEXT[r.status]}</Badge>
      </div>
      <p className="mt-1 text-xs text-slate-500">{r.student?.name}{r.student?.studentId ? ` (${r.student.studentId})` : ''} · {r.student?.email} · asked {fmtDate(r.createdAt)}</p>
      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700"><span className="font-medium">Reason: </span>{r.reason}</p>
      {r.decisionNote && <p className="mt-1 text-sm text-slate-700"><span className="font-medium">Your reply: </span>{r.decisionNote}</p>}
      {r.status === 'PENDING' && (
        <>
          <label className="label mt-3" htmlFor={`rn-${r.id}`}>Reply to the student (optional)</label>
          <input id={`rn-${r.id}`} className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn-primary" disabled={busy} onClick={() => decide('APPROVE')}>{isAdmin ? 'Approve and refund' : 'Approve'}</button>
            <button className="btn-ghost" disabled={busy} onClick={() => decide('DECLINE')}>Decline</button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Approving releases the student's seat{isAdmin ? ' and sends the refund through Razorpay.' : ' and asks the admins to send the money.'}</p>
        </>
      )}
    </div>
  );
}

// Refund requests for events I manage (organisers) or for every event (admins).
export default function RefundRequests() {
  const [status, setStatus] = useState('PENDING');
  const { data, error, reload } = useFetch('/refund-requests', { status });
  const c = data?.counts || {};
  const tabs = [['PENDING', 'Waiting'], ['APPROVED', 'Approved'], ['DECLINED', 'Declined']].map(([v, l]) => ({ value: v, label: `${l}${data ? ` (${c[v] || 0})` : ''}` }));
  return (
    <DashboardShell title="Refund requests" subtitle="Students ask here for events that accept refund requests. Turn this on in the event form (fee above 0).">
      <Tabs tabs={tabs} value={status} onChange={setStatus} />
      <ErrorBox message={error} />
      <div className="mt-4 space-y-3">
        {data && data.requests.length === 0 && <EmptyState icon={Undo2} title="Nothing here">No requests with this status.</EmptyState>}
        {(data?.requests || []).map((r) => <Row key={r.id} r={r} isAdmin={Boolean(data.isAdmin)} onDone={reload} />)}
      </div>
    </DashboardShell>
  );
}
