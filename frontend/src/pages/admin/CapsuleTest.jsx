import { useState } from 'react';
import { Hourglass } from 'lucide-react';
import api from '../../services/api.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// Try the time capsule feature without waiting a month: deliver one student's sealed notes right now.
export default function CapsuleTest() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post('/capsules/test-deliver', { email });
      toast.success(data.delivered ? `${data.delivered} capsule(s) delivered. Check that student's notifications.` : 'That student has no sealed capsules.');
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <DashboardShell title="Time capsule test" subtitle="Deliver a student's sealed notes right now to see how delivery looks.">
      <form onSubmit={go} className="card max-w-lg space-y-3 p-5">
        <p className="flex items-center gap-2 text-sm text-slate-600"><Hourglass className="h-4 w-4" /> The note goes only to that student's notifications. It is not shown here. This is for testing: it delivers early.</p>
        <label className="label" htmlFor="cap-email">Student email</label>
        <input id="cap-email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@college.edu" />
        <button className="btn-primary" disabled={busy}>{busy ? 'Delivering...' : 'Deliver now'}</button>
      </form>
    </DashboardShell>
  );
}
