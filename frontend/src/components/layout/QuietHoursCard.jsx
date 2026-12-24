import { useState } from 'react';
import { MoonStar } from 'lucide-react';
import api from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// Settings card: no phone pop-ups between these times (campus time). Notifications still wait in the app.
export default function QuietHoursCard() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const prefs = user?.notificationPrefs || {};
  const [from, setFrom] = useState(prefs.quietFrom || '23:00');
  const [to, setTo] = useState(prefs.quietTo || '07:00');
  const on = Boolean(prefs.quietFrom && prefs.quietTo);
  const save = async (next) => {
    try {
      const { data } = await api.patch('/auth/me', { notificationPrefs: { ...prefs, quietFrom: next ? from : null, quietTo: next ? to : null } });
      setUser(data.user);
      toast.success(next ? 'Quiet hours saved.' : 'Quiet hours are off.');
    } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="card space-y-3">
      <h2 className="flex items-center gap-2 font-semibold text-slate-900"><MoonStar className="h-5 w-5" /> Quiet hours</h2>
      <p className="text-xs text-slate-500">No phone or browser pop-ups between these times (campus time). Notifications still wait for you in the app.{on ? ` Now: ${prefs.quietFrom} to ${prefs.quietTo}.` : ''}</p>
      <div className="flex flex-wrap items-end gap-2">
        <div><label className="label" htmlFor="qh-from">From</label><input id="qh-from" type="time" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="label" htmlFor="qh-to">To</label><input id="qh-to" type="time" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <button className="btn-primary" onClick={() => save(true)} disabled={!from || !to || from === to}>{on ? 'Update' : 'Turn on'}</button>
        {on && <button className="btn-ghost" onClick={() => save(false)}>Turn off</button>}
      </div>
    </div>
  );
}
