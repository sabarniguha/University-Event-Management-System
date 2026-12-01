import { Link } from 'react-router-dom';
import { MessageSquareText } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Switch } from '../common/Ui.jsx';
import { errMsg } from '../../utils/format.js';

// Settings card: get a text message about an hour before events you registered for. Only shown to students.
export default function TextReminderCard() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const { data } = useFetch('/messaging/status');
  if (user?.role !== 'STUDENT' || !data) return null;
  const prefs = user.notificationPrefs || {};
  const save = async (key, value) => {
    try { const { data: r } = await api.patch('/auth/me', { notificationPrefs: { ...prefs, [key]: value } }); setUser(r.user); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const channels = [['sms', 'SMS', 'A text message about an hour before the event starts.'], ['whatsapp', 'WhatsApp', 'The same reminder on WhatsApp.']];
  const any = data.sms || data.whatsapp;

  return (
    <div className="card space-y-4">
      <h2 className="flex items-center gap-2 font-semibold text-slate-900"><MessageSquareText className="h-5 w-5" /> Text message reminders</h2>
      {!any ? <p className="text-sm text-slate-500">Text reminders are not switched on for this campus yet. In-app, push and email reminders still work.</p> : (
        <>
          {!data.phoneOk && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Add a valid mobile number in <Link className="font-medium underline" to="/profile">your profile</Link> to get text reminders.</p>}
          {channels.filter(([k]) => data[k]).map(([k, title, text]) => (
            <div key={k} className="flex items-center justify-between gap-4">
              <div><p className="text-sm font-medium text-slate-900">{title}</p><p className="text-xs text-slate-500">{text}</p></div>
              <Switch checked={prefs[k] === true} onChange={(v) => save(k, v)} label={title} />
            </div>
          ))}
          <p className="text-xs text-slate-400">Only for events you registered for. Your number is used for reminders only and you can switch this off any time.</p>
        </>
      )}
    </div>
  );
}
