import { useState } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, EmptyState, ErrorBox, Tabs } from '../../components/common/Ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';
import { ISSUE_CATEGORIES } from '../shared/ReportIssue.jsx';

const STATUS_TONE = { OPEN: 'yellow', IN_REVIEW: 'blue', RESOLVED: 'green', DISMISSED: 'gray' };
const STATUS_TEXT = { OPEN: 'New', IN_REVIEW: 'In review', RESOLVED: 'Resolved', DISMISSED: 'Dismissed' };
const catLabel = (c) => (ISSUE_CATEGORIES.find((x) => x[0] === c) || [0, c])[1];

function Row({ r, onSaved }) {
  const toast = useToast();
  const [note, setNote] = useState(r.adminNote || '');
  const [busy, setBusy] = useState(false);
  const save = async (status) => {
    setBusy(true);
    try {
      await api.patch(`/issues/${r.id}`, { ...(status ? { status } : {}), adminNote: note });
      toast.success('Saved. The sender has been notified.');
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className={`card p-4 ${r.urgent && r.status === 'OPEN' ? 'border-red-300' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-medium text-slate-900">{r.urgent && <AlertTriangle className="h-4 w-4 text-red-600" aria-label="Urgent" />}{r.subject}</p>
        <Badge tone={STATUS_TONE[r.status]}>{STATUS_TEXT[r.status]}</Badge>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {catLabel(r.category)} · {fmtDate(r.createdAt)} · {r.reporter ? `${r.reporter.name} (${r.reporter.role.toLowerCase()}${r.reporter.department ? ', ' + r.reporter.department : ''}) · ${r.reporter.email}` : 'Anonymous'}
        {r.location ? ` · ${r.location}` : ''}{r.event ? ` · Event: ${r.event.title}` : ''}
      </p>
      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{r.details}</p>
      <label className="label mt-3" htmlFor={`note-${r.id}`}>Reply to the sender (optional)</label>
      <textarea id={`note-${r.id}`} className="input" maxLength={1000} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is being done about it" />
      <div className="mt-2 flex flex-wrap gap-2">
        {r.status !== 'IN_REVIEW' && <button className="btn-outline" disabled={busy} onClick={() => save('IN_REVIEW')}>Mark in review</button>}
        {r.status !== 'RESOLVED' && <button className="btn-primary" disabled={busy} onClick={() => save('RESOLVED')}>Mark resolved</button>}
        {r.status !== 'DISMISSED' && <button className="btn-ghost" disabled={busy} onClick={() => save('DISMISSED')}>Dismiss</button>}
        {r.status !== 'OPEN' && <button className="btn-ghost" disabled={busy} onClick={() => save('OPEN')}>Reopen</button>}
        {note !== (r.adminNote || '') && <button className="btn-ghost" disabled={busy} onClick={() => save(null)}>Save reply only</button>}
      </div>
    </div>
  );
}

// Admin inbox for issue and safety reports. Urgent new ones (safety, harassment) float to the top.
export default function IssueReports() {
  const [status, setStatus] = useState('OPEN');
  const { data, error, reload } = useFetch('/issues', { status });
  const c = data?.counts || {};
  const tabs = ['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'].map((s) => ({ value: s, label: `${STATUS_TEXT[s]}${data ? ` (${c[s] || 0})` : ''}` }));
  return (
    <DashboardShell title="Issue reports" subtitle="Safety and issue reports from students and organisers. Anonymous reports do not show who sent them.">
      <Tabs tabs={tabs} value={status} onChange={setStatus} />
      <ErrorBox message={error} />
      <div className="mt-4 space-y-3">
        {data && data.reports.length === 0 && <EmptyState icon={ShieldAlert} title="Nothing here">No reports with this status.</EmptyState>}
        {(data?.reports || []).map((r) => <Row key={r.id} r={r} onSaved={reload} />)}
      </div>
    </DashboardShell>
  );
}
