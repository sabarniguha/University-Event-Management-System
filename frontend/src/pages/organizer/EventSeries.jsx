import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Repeat } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

// Turn one event into a repeating series (weekly, every two weeks or monthly). New dates are created as drafts.
export default function EventSeries() {
  const { id } = useParams();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(`/event-series/for-event/${id}`);
  const [frequency, setFrequency] = useState('WEEKLY');
  const [count, setCount] = useState(8);
  const [plan, setPlan] = useState(null);
  const [planError, setPlanError] = useState('');
  const [busy, setBusy] = useState(false);

  const hasSeries = Boolean(data?.series);
  useEffect(() => {
    if (loading || hasSeries) return undefined;
    const n = Number(count);
    if (!Number.isInteger(n) || n < 2 || n > 26) { setPlan(null); setPlanError('Choose between 2 and 26 events.'); return undefined; }
    let live = true;
    const t = setTimeout(() => {
      api.get('/event-series/preview', { params: { eventId: id, frequency, count: n } })
        .then((r) => { if (live) { setPlan(r.data); setPlanError(''); } })
        .catch((e) => { if (live) { setPlan(null); setPlanError(errMsg(e)); } });
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [id, frequency, count, loading, hasSeries]);

  const act = async (fn, ok) => {
    setBusy(true);
    try { const r = await fn(); toast.success(typeof ok === 'function' ? ok(r.data) : ok); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const create = () => act(() => api.post('/event-series', { eventId: Number(id), frequency, count: Number(count) }), (d) => `Created ${d.series.events.length} events. The new ones are drafts.`);
  const publish = () => act(() => api.post(`/event-series/${data.series.id}/publish`), (d) => (d.submitted ? `${d.submitted} events sent for approval.` : `${d.published} events published.`));
  const discard = () => { if (window.confirm('Delete the drafts of this series? Published events are kept.')) act(() => api.delete(`/event-series/${data.series.id}/drafts`), (d) => `${d.removed} drafts removed.`); };

  if (loading) return <Loader />;
  const s = data?.series;
  return (
    <DashboardShell title="Repeat this event" subtitle="Create a weekly or monthly series from this event. Each date becomes its own event with its own registrations, attendance and certificates."
      actions={<Link to={`/organizer/events/${id}/registrations`} className="btn-outline">Back to registrations</Link>}>
      <ErrorBox message={error} />
      {s ? (
        <section className="card">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Repeat className="h-4 w-4" /> {s.title} <span className="text-xs font-normal text-slate-500">repeats {s.frequency}</span></h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {s.events.map((e, i) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><span className="mr-2 text-slate-400">{i + 1}.</span><span className="font-medium">{fmtDate(e.startsAt)}</span> <Badge>{e.status}</Badge></span>
                <span className="flex gap-2"><Link to={`/organizer/events/${e.id}/edit`} className="btn-outline btn-sm">Edit</Link><Link to={`/organizer/events/${e.id}/registrations`} className="btn-outline btn-sm">Registrations</Link></span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            {s.events.some((e) => e.status === 'DRAFT') && <><button className="btn-primary" disabled={busy} onClick={publish}>Publish all drafts</button><button className="btn-outline text-red-600" disabled={busy} onClick={discard}>Discard drafts</button></>}
          </div>
          <p className="mt-2 text-xs text-slate-500">Publishing follows the usual rules: if events need admin approval on this platform, they are sent for approval. Edit any single date to change its venue, time or details.</p>
        </section>
      ) : (
        <>
          <section className="card grid gap-3 sm:grid-cols-3">
            <div><label className="label" htmlFor="fq">Repeats</label>
              <select id="fq" className="input" value={frequency} onChange={(e) => setFrequency(e.target.value)}><option value="WEEKLY">Every week</option><option value="BIWEEKLY">Every two weeks</option><option value="MONTHLY">Every month (same date)</option></select></div>
            <div><label className="label" htmlFor="cn">Number of events (including this one)</label>
              <input id="cn" type="number" min={2} max={26} className="input" value={count} onChange={(e) => setCount(e.target.value)} /></div>
            <div className="flex items-end"><button className="btn-primary w-full" disabled={busy || !plan} onClick={create}><Repeat className="h-4 w-4" /> Create series</button></div>
          </section>
          {planError && <p className="text-sm text-red-600" role="alert">{planError}</p>}
          {plan && (
            <section className="card">
              <h2 className="mb-2 font-semibold text-slate-900">These dates will be created</h2>
              <ol className="divide-y divide-slate-100 text-sm">
                {plan.dates.map((d) => (
                  <li key={d.number} className="py-2">
                    <span className="mr-2 text-slate-400">{d.number}.</span><span className="font-medium">{fmtDate(d.startsAt)}</span> <span className="text-xs text-slate-400">to {fmtDate(d.endsAt)}</span>
                    {d.original && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">this event</span>}
                    {d.clashes.length > 0 && <p className="mt-1 flex items-center gap-1 text-xs text-amber-800"><AlertTriangle className="h-3.5 w-3.5" /> Venue already used then by {d.clashes.map((c) => c.title).join(', ')}</p>}
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-xs text-slate-500">The new events are created as drafts with the same details, fee, capacity and settings. Nothing goes live until you publish. Registrations are separate for every date.</p>
            </section>
          )}
        </>
      )}
    </DashboardShell>
  );
}
