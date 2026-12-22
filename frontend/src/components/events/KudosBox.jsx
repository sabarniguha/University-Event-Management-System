import { useState } from 'react';
import { Heart } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// Thank the organiser or another attendee. Shown only to people who were checked in, once the event has started.
export default function KudosBox({ eventId }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/kudos/event/${eventId}`);
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  if (!data || !data.allowed) return null;
  const left = data.max - data.sent.length;
  const options = data.people.filter((p) => !data.sent.includes(p.id));

  const send = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.post('/kudos', { eventId, toUserId: Number(to), message }); toast.success('Thank-you sent.'); setTo(''); setMessage(''); reload(); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Heart className="h-4 w-4 text-brand-600" /> Say thanks</h2>
        <p className="text-xs text-slate-500">Thank the organiser or someone you met here. {left > 0 ? `You can send ${left} more.` : 'You have used all your thank-yous for this event.'}</p>
      </div>
      {left > 0 && options.length > 0 && (
        <form onSubmit={send} className="grid gap-2 sm:grid-cols-[14rem_1fr_auto]">
          <select aria-label="Who to thank" required className="input" value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">Choose a person</option>
            {options.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input aria-label="Your message" required minLength={3} maxLength={140} className="input" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="e.g. Thanks for helping me find my seat!" />
          <button className="btn-primary" disabled={busy}>Send</button>
        </form>
      )}
    </section>
  );
}
