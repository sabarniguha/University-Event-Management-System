import { useState } from 'react';
import { Ban, RotateCcw } from 'lucide-react';
import api from '../../services/api.js';
import { ConfirmDialog } from '../common/Ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// Cancel (or put back) an upcoming event from the events list. Cancelling tells every registered student and, 30 minutes later,
// refunds everyone who paid. Reopening within that time stops the refunds.
export default function CancelEventButton({ event, onDone }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const upcoming = new Date(event.endsAt) > new Date();
  const cancelled = event.status === 'CANCELLED';
  if (!upcoming || !(cancelled || event.status === 'PUBLISHED')) return null;

  const go = async () => {
    setBusy(true);
    try {
      await api.patch(`/events/${event.id}`, { status: cancelled ? 'PUBLISHED' : 'CANCELLED' });
      toast.success(cancelled ? 'Event reopened.' : 'Event cancelled. Students are being told.' + (event.fee > 0 ? ' Paid students are refunded in about 30 minutes.' : ''));
      setOpen(false); onDone && onDone();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <button className={`btn-ghost btn-sm ${cancelled ? '' : 'text-red-600'}`} title={cancelled ? 'Reopen event' : 'Cancel event'} aria-label={cancelled ? 'Reopen event' : 'Cancel event'} onClick={() => setOpen(true)}>
        {cancelled ? <RotateCcw className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
      </button>
      <ConfirmDialog open={open} onClose={() => setOpen(false)} danger={!cancelled} busy={busy}
        title={cancelled ? 'Reopen this event?' : 'Cancel this event?'}
        message={cancelled
          ? `"${event.title}" goes back to published. If paid students have not been refunded yet, they will not be.`
          : `"${event.title}" will be cancelled and every registered student is notified.${event.fee > 0 ? ' Everyone who paid is refunded automatically about 30 minutes from now. Reopen it before then to stop the refunds.' : ''}`}
        confirmLabel={cancelled ? 'Reopen event' : 'Cancel event'} onConfirm={go} />
    </>
  );
}
