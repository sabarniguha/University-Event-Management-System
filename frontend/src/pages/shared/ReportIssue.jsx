import { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, EmptyState, ErrorBox } from '../../components/common/Ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

export const ISSUE_CATEGORIES = [
  ['SAFETY', 'Safety concern'], ['HARASSMENT', 'Harassment or misbehaviour'], ['VENUE', 'Venue or facilities'],
  ['ORGANISATION', 'Event organisation'], ['PAYMENT', 'Payment or refund'], ['TECHNICAL', 'Problem with the app'], ['OTHER', 'Something else'],
];
const STATUS_TONE = { OPEN: 'yellow', IN_REVIEW: 'blue', RESOLVED: 'green', DISMISSED: 'gray' };
export const statusLabel = (s) => ({ OPEN: 'Received', IN_REVIEW: 'Being looked at', RESOLVED: 'Resolved', DISMISSED: 'Closed' }[s] || s);
const catLabel = (c) => (ISSUE_CATEGORIES.find((x) => x[0] === c) || [0, c])[1];
const blank = { category: 'SAFETY', subject: '', details: '', location: '', anonymous: false };

// Anyone signed in can tell the admins about a problem. Reports can be sent without the admins seeing the sender's name.
export default function ReportIssue() {
  const toast = useToast();
  const { data, error, reload } = useFetch('/issues/mine');
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/issues', { ...f, location: f.location.trim() });
      toast.success('Report sent. The admins have been told, and you will be notified of updates.');
      setF(blank);
      reload();
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <DashboardShell title="Report an issue" subtitle="Tell the admins about a safety concern, misbehaviour, a venue problem or anything that is not right.">
      <div className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
        If someone is in immediate danger, contact campus security or emergency services first. This box is read by the admins, not monitored around the clock.
      </div>
      <form onSubmit={submit} className="card space-y-4 p-5">
        <div>
          <label className="label" htmlFor="ri-cat">What is it about?</label>
          <select id="ri-cat" className="input" value={f.category} onChange={set('category')}>
            {ISSUE_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="ri-sub">Short title</label>
          <input id="ri-sub" className="input" maxLength={120} required value={f.subject} onChange={set('subject')} placeholder="e.g. Broken lights near the gate" />
        </div>
        <div>
          <label className="label" htmlFor="ri-det">What happened?</label>
          <textarea id="ri-det" className="input min-h-[120px]" maxLength={2000} required value={f.details} onChange={set('details')} placeholder="Describe it in your own words: what, when and who was involved if you know." />
          <p className="mt-1 text-xs text-slate-500">{f.details.length}/2000</p>
        </div>
        <div>
          <label className="label" htmlFor="ri-loc">Where? (optional)</label>
          <input id="ri-loc" className="input" maxLength={120} value={f.location} onChange={set('location')} placeholder="Building, room or event venue" />
        </div>
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" className="mt-1" checked={f.anonymous} onChange={set('anonymous')} />
          <span>Do not show my name to the admins. <span className="text-slate-500">You can still follow this report below, but they cannot tell who sent it, so they may not be able to ask you questions.</span></span>
        </label>
        <button className="btn-primary" disabled={busy}>{busy ? 'Sending...' : 'Send report'}</button>
      </form>

      <h2 className="mb-2 mt-8 text-lg font-semibold text-slate-900">My reports</h2>
      <ErrorBox message={error} />
      {data && data.reports.length === 0 && <EmptyState icon={ShieldAlert} title="No reports yet">Anything you send will be listed here with its progress.</EmptyState>}
      <div className="space-y-3">
        {(data?.reports || []).map((r) => (
          <div key={r.id} className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-slate-900">{r.subject}</p>
              <Badge tone={STATUS_TONE[r.status]}>{statusLabel(r.status)}</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">{catLabel(r.category)} · {fmtDate(r.createdAt)}{r.anonymous ? ' · sent without your name' : ''}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{r.details}</p>
            {r.adminNote && <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-sm text-slate-800"><span className="font-medium">Reply from admin: </span>{r.adminNote}</p>}
          </div>
        ))}
      </div>
    </DashboardShell>
  );
}
