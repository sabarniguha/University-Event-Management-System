import { useState } from 'react';
import { Gift } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { Badge, Modal } from '../common/Ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

// Offers waiting for me, and the seats I have offered. Shown on My Registrations.
export function SeatTransferBox({ onChange }) {
  const toast = useToast();
  const { data, reload } = useFetch('/seat-transfers/mine');
  const [busy, setBusy] = useState(0);
  if (!data) return null;
  const waiting = data.outgoing.filter((t) => t.status === 'PENDING');
  if (data.incoming.length === 0 && waiting.length === 0) return null;

  const answer = async (id, action) => {
    setBusy(id);
    try {
      await api.patch(`/seat-transfers/${id}`, { action });
      toast.success(action === 'accept' ? 'The seat is yours. Your ticket is under My Tickets.' : 'Offer declined.');
      reload(); onChange && onChange();
    } catch (e) { toast.error(errMsg(e)); reload(); } finally { setBusy(0); }
  };
  const withdraw = async (id) => {
    setBusy(id);
    try { await api.delete(`/seat-transfers/${id}`); toast.success('Offer withdrawn. The seat is still yours.'); reload(); onChange && onChange(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(0); }
  };

  return (
    <section className="card space-y-3 border-brand-200 bg-brand-50/40">
      <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Gift className="h-4 w-4 text-brand-600" /> Seat offers</h2>
      {data.incoming.map((t) => (
        <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white p-3">
          <div className="min-w-0">
            <p className="font-medium text-slate-900">{t.from?.name} is giving you a seat for "{t.event?.title}"</p>
            <p className="text-xs text-slate-500">{t.event && fmtDate(t.event.startsAt)} - {t.event?.venue}{t.note ? ` - "${t.note}"` : ''}</p>
            {t.event?.fee > 0 && <p className="text-xs text-slate-500">This is a paid seat. {t.from?.name} already paid for it, so you do not pay again.</p>}
          </div>
          <div className="flex gap-2">
            <button className="btn-primary btn-sm" disabled={busy === t.id} onClick={() => answer(t.id, 'accept')}>Accept</button>
            <button className="btn-outline btn-sm" disabled={busy === t.id} onClick={() => answer(t.id, 'decline')}>Decline</button>
          </div>
        </div>
      ))}
      {waiting.map((t) => (
        <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white p-3">
          <p className="text-sm text-slate-700">You offered your seat for "{t.event?.title}" to {t.to?.name} <Badge tone="yellow">Waiting</Badge></p>
          <button className="btn-ghost btn-sm text-red-600" disabled={busy === t.id} onClick={() => withdraw(t.id)}>Withdraw</button>
        </div>
      ))}
    </section>
  );
}

// "Give seat" button for one confirmed registration: asks for the friend's email and sends the offer.
export function GiveSeatButton({ registration, onDone }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const paid = registration.event?.fee > 0;

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/seat-transfers', { registrationId: registration.id, email, note });
      toast.success('Offer sent. Your friend has to accept it. Until then the seat is still yours.');
      setOpen(false); setEmail(''); setNote(''); onDone && onDone();
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <>
      <button className="btn-ghost btn-sm mr-2" onClick={() => setOpen(true)}>Give seat</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Give your seat to a friend">
        <form onSubmit={send} className="space-y-3">
          <p className="text-sm text-slate-600">Can not come to "{registration.event?.title}"? Hand your seat to a friend instead of cancelling. They must have a UniEvents student account and accept the offer. Your ticket stops working once they accept.</p>
          {paid && <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">This seat is paid. The payment moves to your friend with the seat, so any refund would go to the original payment method.</p>}
          <div><label className="label" htmlFor="gs-email">Friend's email</label><input id="gs-email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="friend@college.edu" /></div>
          <div><label className="label" htmlFor="gs-note">Message (optional)</label><input id="gs-note" className="input" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => setOpen(false)}>Close</button><button className="btn-primary" disabled={busy}>{busy ? 'Sending...' : 'Send offer'}</button></div>
        </form>
      </Modal>
    </>
  );
}
