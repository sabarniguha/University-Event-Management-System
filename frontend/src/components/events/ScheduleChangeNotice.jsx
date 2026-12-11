import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { ConfirmDialog } from '../common/Ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

const when = (d) => new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });

// Shows what changed when an organiser moved the event, and lets a registered student cancel for free (with a full refund)
// for a few days afterwards.
export default function ScheduleChangeNotice({ eventId, onChanged }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/schedule-changes/event/${eventId}`);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!data || !data.change) return null;
  const c = data.change;
  const timeMoved = c.old.startsAt !== c.new.startsAt || c.old.endsAt !== c.new.endsAt;
  const venueMoved = c.old.venue !== c.new.venue;

  const go = async () => {
    setBusy(true);
    try {
      const { data: r } = await api.post(`/schedule-changes/event/${eventId}/free-cancel`);
      toast.success(r.refund === 'REFUNDED' ? 'Cancelled. Your refund is on its way.' : r.refund === 'PENDING' ? 'Cancelled. Your refund will be sent shortly.' : 'Cancelled.');
      setOpen(false); reload(); onChanged && onChanged();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <section className="rounded-xl border border-amber-300 bg-amber-50 p-4">
      <h3 className="flex items-center gap-2 font-semibold text-amber-900"><CalendarClock className="h-5 w-5" /> The schedule changed</h3>
      <ul className="mt-2 space-y-1 text-sm text-amber-900">
        {timeMoved && <li><b>Time:</b> <s>{when(c.old.startsAt)}</s> &rarr; {when(c.new.startsAt)}</li>}
        {venueMoved && <li><b>Venue:</b> <s>{c.old.venue}</s> &rarr; {c.new.venue}</li>}
      </ul>
      {data.canFreeCancel && (
        <>
          <p className="mt-2 text-sm text-amber-900">If the new plan does not suit you, you can cancel for free, with a full refund if you paid, until {when(c.freeUntil)}.</p>
          <button className="btn-outline btn-sm mt-2" onClick={() => setOpen(true)}>Cancel my seat for free</button>
          <ConfirmDialog open={open} onClose={() => setOpen(false)} danger busy={busy} title="Cancel your seat?" message="Your seat is released and anything you paid for it is refunded in full. This cannot be undone." confirmLabel="Cancel my seat" onConfirm={go} />
        </>
      )}
    </section>
  );
}
