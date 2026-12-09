import { useState } from 'react';
import { Hourglass } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

// A private note to your future self, sealed at the event and delivered about a month after it ends.
export default function EventCapsule({ eventId }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/capsules/event/${eventId}`);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!data || (!data.canWrite && !data.capsule)) return null;
  const sealed = data.capsule && !data.capsule.delivered;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await api.put(`/capsules/event/${eventId}`, { message: text }); toast.success('Sealed. It will find you after the event.'); setText(''); setEditing(false); reload(); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const discard = async () => {
    try { await api.delete(`/capsules/event/${eventId}`); toast.success('Capsule removed.'); reload(); } catch (err) { toast.error(errMsg(err)); }
  };

  return (
    <section className="card p-5">
      <h3 className="flex items-center gap-2 font-semibold text-slate-900"><Hourglass className="h-5 w-5 text-brand-600" /> Time capsule</h3>
      {data.capsule?.delivered ? (
        <p className="mt-2 text-sm text-slate-700">Your note arrived: &ldquo;{data.capsule.message}&rdquo;</p>
      ) : sealed && !editing ? (
        <>
          <p className="mt-2 text-sm text-slate-600">Your note is sealed. It will be delivered on {fmtDate(data.capsule.deliverAt)}, about a month after this event. Nobody else can read it.</p>
          <div className="mt-3 flex gap-2">
            <button className="btn-outline btn-sm" onClick={() => setEditing(true)}>Write it again</button>
            <button className="btn-ghost btn-sm text-red-600" onClick={discard}>Throw it away</button>
          </div>
        </>
      ) : (
        <form onSubmit={save} className="mt-2 space-y-2">
          <p className="text-sm text-slate-600">Write a few words to yourself: how you feel, what you hope to learn, what you want to remember. It stays sealed and arrives about a month after the event.</p>
          <textarea className="input min-h-[90px]" required minLength={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} aria-label="Note to your future self" />
          <div className="flex items-center gap-2">
            <button className="btn-primary" disabled={busy}>{busy ? 'Sealing...' : 'Seal it'}</button>
            {editing && <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>Cancel</button>}
            <span className="ml-auto text-xs text-slate-500">{text.length}/500</span>
          </div>
        </form>
      )}
    </section>
  );
}
