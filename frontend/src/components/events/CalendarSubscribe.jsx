import { useState } from 'react';
import { CalendarPlus, Copy } from 'lucide-react';
import api from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// Students: one link to add to Google, Apple or Outlook calendar so registered events appear there on their own.
export default function CalendarSubscribe() {
  const toast = useToast();
  const [link, setLink] = useState(null);
  const [busy, setBusy] = useState(false);

  const get = async () => {
    setBusy(true);
    try { const { data } = await api.get('/calendar-feed/link'); setLink(data); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(link.url); toast.success('Link copied'); } catch { toast.error('Could not copy. Select the link and copy it by hand.'); }
  };

  return (
    <section className="card" aria-labelledby="subscribe-title">
      <h2 id="subscribe-title" className="mb-1 flex items-center gap-2 font-semibold text-slate-900"><CalendarPlus className="h-5 w-5 text-brand-600" /> Add my events to my phone calendar</h2>
      <p className="text-sm text-slate-600">Get one link, add it once to Google, Apple or Outlook calendar, and every event you register for shows up there automatically, with a reminder an hour before.</p>
      {!link ? <button className="btn-primary mt-3" onClick={get} disabled={busy}>{busy ? 'Getting your link...' : 'Get my calendar link'}</button> : (
        <div className="mt-3 space-y-3">
          <div className="flex gap-2">
            <input className="input flex-1 text-xs" readOnly value={link.url} onFocus={(e) => e.target.select()} aria-label="Your personal calendar link" />
            <button className="btn-outline inline-flex items-center gap-1" onClick={copy}><Copy className="h-4 w-4" /> Copy</button>
          </div>
          <a href={link.webcal} className="btn-outline inline-flex">Open in my calendar app</a>
          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600">
            <li><strong>Google Calendar (computer):</strong> Other calendars, plus sign, From URL, paste the link, Add calendar.</li>
            <li><strong>iPhone:</strong> Settings, Calendar, Accounts, Add Account, Other, Add Subscribed Calendar, paste the link.</li>
            <li><strong>Outlook:</strong> Add calendar, Subscribe from web, paste the link.</li>
          </ul>
          <p className="text-xs text-amber-700">Keep this link private: anyone who has it can see the titles and times of events you registered for. Changing your password makes the old link stop working. Calendar apps refresh every few hours, so new registrations can take a while to appear.</p>
        </div>
      )}
    </section>
  );
}
