import { useState } from 'react';
import { Check, UserPlus, Users } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// "Going with friends": see who invited you, and invite friends once you are registered. Students only.
export default function EventFriends({ eventId }) {
  const { user } = useAuth();
  const toast = useToast();
  const student = user?.role === 'STUDENT';
  const { data, reload } = useFetch(student ? `/invites/event/${eventId}` : null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  if (!student || !data) return null;
  const { registered, upcoming, sent, received, remaining } = data;
  if (!registered && received.length === 0) return null;

  const send = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const { data: r } = await api.post(`/invites/event/${eventId}`, { email }); toast.success(r.message); setEmail(''); reload(); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <section className="card" aria-labelledby="friends-title">
      <h2 id="friends-title" className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-900"><Users className="h-5 w-5 text-sky-500" /> Going with friends</h2>

      {received.length > 0 && (
        <div className="mb-3 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900">
          {received.map((r) => <p key={r.id}><strong>{r.from}</strong> invited you to this event{r.fromGoing ? ' and is going' : ''}. Press Register above to join them.</p>)}
        </div>
      )}

      {registered && (
        <>
          {upcoming ? (
            <form onSubmit={send} className="flex flex-wrap items-end gap-2">
              <label className="min-w-[220px] flex-1 text-sm font-medium text-slate-700">Invite a friend by their college email
                <input type="email" required className="input mt-1" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="friend@college.edu" maxLength={200} />
              </label>
              <button className="btn-primary inline-flex items-center gap-1" disabled={busy || remaining === 0}><UserPlus className="h-4 w-4" /> Send invite</button>
              <p className="w-full text-xs text-slate-500">They get a notification with a link to this event. You can invite {remaining} more friend{remaining === 1 ? '' : 's'}.</p>
            </form>
          ) : <p className="text-sm text-slate-500">This event has started, so new invites are closed.</p>}
          {sent.length > 0 && (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {sent.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2">
                  <span className="text-slate-700">{s.name}</span>
                  {s.going ? <span className="flex items-center gap-1 font-medium text-emerald-600"><Check className="h-4 w-4" /> Going with you</span> : <span className="text-slate-400">Invited</span>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
