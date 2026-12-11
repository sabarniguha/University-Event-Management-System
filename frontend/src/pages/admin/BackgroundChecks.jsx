import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import api from '../../services/api.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// Runs the schedule-change check right now and shows what it saw, instead of waiting for the 5 minute timer.
export default function BackgroundChecks() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const run = async () => {
    setBusy(true);
    try { const { data } = await api.post('/schedule-changes/run'); setResult(data); toast.success(data.changes ? `${data.changes} change(s) found. Students are being told.` : 'Check finished. No new changes.'); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <DashboardShell title="Background checks" subtitle="Run a check now instead of waiting for the automatic one (every 5 minutes).">
      <div className="card max-w-2xl space-y-3 p-5">
        <p className="flex items-center gap-2 font-medium text-slate-900"><CalendarClock className="h-4 w-4" /> Schedule changes</p>
        <p className="text-sm text-slate-600">Looks at every published, upcoming event. The first time it sees an event it only remembers its date and venue. After that, any change to the date, time or venue is announced to registered students. To test: press the button once, edit an event's venue, then press it again.</p>
        <button className="btn-primary" disabled={busy} onClick={run}>{busy ? 'Checking...' : 'Check schedule changes now'}</button>
        {result && (
          <div className="text-sm">
            <p className="text-slate-700">Checked {result.checked} event(s), found {result.changes} change(s).</p>
            <ul className="mt-2 max-h-72 space-y-1 overflow-auto">
              {result.report.map((r) => <li key={r.id} className={r.result.startsWith('CHANGED') ? 'font-medium text-amber-700' : 'text-slate-600'}>{r.title} <span className="text-slate-400">({r.venue})</span>: {r.result}</li>)}
            </ul>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
