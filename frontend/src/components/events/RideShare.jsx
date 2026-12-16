import { useState } from 'react';
import { Car } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { Badge } from '../common/Ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

const REQ_TONE = { PENDING: 'yellow', ACCEPTED: 'green', DECLINED: 'gray' };
const Contact = ({ c }) => (c ? <p className="mt-1 rounded bg-emerald-50 px-2 py-1 text-xs text-emerald-800">{c.name}: {c.phone ? `${c.phone} - ` : ''}{c.email}</p> : null);

// Ride share for one event. Only students holding a confirmed seat see it; contact details are shared only after a match.
export default function RideShare({ eventId }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/rides/event/${eventId}`);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!data || !data.allowed) return null;

  const run = async (fn, ok) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await api.post(`/rides/event/${eventId}`, { kind: form.kind, fromPlace: form.fromPlace, departAt: new Date(form.departAt).toISOString(), seats: Number(form.seats), note: form.note });
      setForm(null);
    }, 'Posted.');
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Car className="h-4 w-4 text-brand-600" /> Ride share</h2>
          <p className="text-xs text-slate-500">Going to this event? Share a ride. Only students registered for it can see this. Phone numbers are shared only with the person you are matched with.</p>
        </div>
        {!form && (
          <div className="flex gap-2">
            <button className="btn-outline btn-sm" onClick={() => setForm({ kind: 'OFFER', fromPlace: '', departAt: '', seats: 2, note: '' })}>Offer a ride</button>
            <button className="btn-outline btn-sm" onClick={() => setForm({ kind: 'WANT', fromPlace: '', departAt: '', seats: 1, note: '' })}>I need a ride</button>
          </div>
        )}
      </div>

      {form && (
        <form onSubmit={save} className="space-y-3 rounded-lg bg-slate-50 p-3">
          <p className="text-sm font-medium text-slate-800">{form.kind === 'OFFER' ? 'Offer a ride' : 'Ask for a ride'}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label" htmlFor="rs-from">Leaving from</label><input id="rs-from" className="input" required minLength={3} maxLength={100} value={form.fromPlace} onChange={set('fromPlace')} placeholder="e.g. Salt Lake Sector V" /></div>
            <div><label className="label" htmlFor="rs-at">Leaving at</label><input id="rs-at" type="datetime-local" className="input" required value={form.departAt} onChange={set('departAt')} /></div>
            {form.kind === 'OFFER' && <div><label className="label" htmlFor="rs-seats">Free seats</label><input id="rs-seats" type="number" min={1} max={8} className="input" value={form.seats} onChange={set('seats')} /></div>}
          </div>
          <div><label className="label" htmlFor="rs-note">Note (optional)</label><input id="rs-note" className="input" maxLength={200} value={form.note} onChange={set('note')} placeholder="Bike or car, split fuel, stops on the way..." /></div>
          <div className="flex justify-end gap-2"><button type="button" className="btn-outline btn-sm" onClick={() => setForm(null)}>Close</button><button className="btn-primary btn-sm" disabled={busy}>Post</button></div>
        </form>
      )}

      {data.rides.length === 0 && !form && <p className="text-sm text-slate-500">No rides yet. Be the first to post one.</p>}
      {data.rides.map((r) => (
        <div key={r.id} className="rounded-lg border border-slate-200 p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium text-slate-900">{r.kind === 'OFFER' ? 'Ride from' : 'Needs a ride from'} {r.fromPlace}</p>
              <p className="text-xs text-slate-500">{fmtDate(r.departAt)} - {r.mine ? 'You' : r.poster.name}{r.poster.department ? `, ${r.poster.department}` : ''} - {r.kind === 'OFFER' ? `${r.seatsLeft} of ${r.seats} seat(s) left` : r.status === 'FULL' ? 'Lift found' : 'Looking for a lift'}</p>
              {r.note && <p className="mt-1 text-sm text-slate-600">{r.note}</p>}
              <Contact c={r.contact} />
            </div>
            <div className="flex items-center gap-2">
              {r.status === 'FULL' && <Badge tone="green">{r.kind === 'OFFER' ? 'Full' : 'Matched'}</Badge>}
              {r.mine && <button className="btn-ghost btn-sm text-red-600" disabled={busy} onClick={() => run(() => api.delete(`/rides/${r.id}`), 'Post cancelled.')}>Cancel post</button>}
              {!r.mine && !r.myRequest && r.status === 'OPEN' && (
                <button className="btn-primary btn-sm" disabled={busy} onClick={() => run(() => api.post(`/rides/${r.id}/request`, {}), r.kind === 'OFFER' ? 'Requested. You will be told when they answer.' : 'Sent. They will be told you can help.')}>{r.kind === 'OFFER' ? 'Ask for a seat' : 'I can give a lift'}</button>
              )}
              {!r.mine && r.myRequest && (
                <>
                  <Badge tone={REQ_TONE[r.myRequest.status]}>{r.myRequest.status}</Badge>
                  {['PENDING', 'ACCEPTED'].includes(r.myRequest.status) && <button className="btn-ghost btn-sm" disabled={busy} onClick={() => run(() => api.delete(`/rides/requests/${r.myRequest.id}`), 'Withdrawn.')}>Withdraw</button>}
                </>
              )}
            </div>
          </div>
          {r.mine && r.requests && r.requests.length > 0 && (
            <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
              {r.requests.map((q) => (
                <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="text-slate-800">{q.user.name}{q.user.department ? `, ${q.user.department}` : ''} <Badge tone={REQ_TONE[q.status]}>{q.status}</Badge></p>
                    {q.message && <p className="text-xs text-slate-500">"{q.message}"</p>}
                    <Contact c={q.contact} />
                  </div>
                  {q.status === 'PENDING' && (
                    <div className="flex gap-2">
                      <button className="btn-primary btn-sm" disabled={busy} onClick={() => run(() => api.patch(`/rides/requests/${q.id}`, { action: 'accept' }), 'Accepted. Contact details are now visible.')}>Accept</button>
                      <button className="btn-outline btn-sm" disabled={busy} onClick={() => run(() => api.patch(`/rides/requests/${q.id}`, { action: 'decline' }))}>Decline</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      <p className="text-xs text-slate-400">Meet in public places and share your trip with someone you trust. Problems? Use Report an Issue.</p>
    </section>
  );
}
