import { Newspaper } from 'lucide-react';
import api from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Switch } from '../common/Ui.jsx';
import { errMsg } from '../../utils/format.js';

// Settings card: a Monday-morning summary of what is happening on campus this week. Off until the person turns it on.
export default function DigestCard() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const prefs = user?.notificationPrefs || {};
  const save = async (value) => {
    try {
      const { data } = await api.patch('/auth/me', { notificationPrefs: { ...prefs, digest: value } });
      setUser(data.user);
      toast.success(value ? 'Weekly digest is on. You will get it every Monday morning.' : 'Weekly digest is off.');
    } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="card space-y-3">
      <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Newspaper className="h-5 w-5" /> Weekly digest</h2>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-900">Your week on campus</p>
          <p className="text-xs text-slate-500">Every Monday morning: the events happening in the next 7 days, with the ones you registered for first. Sent as a notification, and by email when the campus has email set up.</p>
        </div>
        <Switch checked={prefs.digest === true} onChange={save} label="Weekly digest" />
      </div>
    </div>
  );
}
