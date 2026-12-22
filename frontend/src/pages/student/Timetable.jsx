import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { errMsg } from '../../utils/format.js';

const DAYS = [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday'], [7, 'Sunday']];

// A student's weekly classes. Event pages use it to warn when an event clashes with a class.
function FreeTimeEvents() {
  const { data } = useFetch('/timetable/fits');
  if (!data?.hasTimetable) return null;
  const fmt = (d) => new Date(d).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return (
    <section className="card space-y-2">
      <h2 className="text-sm font-semibold text-slate-900">Events that fit your free time</h2>
      <p className="text-xs text-slate-500">Upcoming events in the next 30 days that do not clash with any class{data.skipped ? ` (${data.skipped} hidden because they clash)` : ''}.</p>
      {data.events.length === 0 && <p className="text-sm text-slate-500">Nothing open right now that avoids your classes.</p>}
      <ul className="divide-y divide-slate-100 text-sm">
        {data.events.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
            <span><Link className="font-medium text-brand-700 hover:underline" to={`/events/${e.id}`}>{e.title}</Link> <span className="text-slate-500">{fmt(e.startsAt)} · {e.venue}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Timetable() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/timetable');
  const [f, setF] = useState({ weekday: 1, start: '10:00', end: '11:00', title: '' });
  const [busy, setBusy] = useState(false);
  if (loading) return <Loader />;
  const slots = data?.slots || [];

  const add = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.post('/timetable', f); setF({ ...f, title: '' }); toast.success('Class added.'); reload(); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const remove = async (id) => { try { await api.delete(`/timetable/${id}`); reload(); } catch (err) { toast.error(errMsg(err)); } };

  return (
    <DashboardShell title="My Timetable" subtitle="Add your weekly classes once. Event pages will warn you when an event clashes with a class. Times are campus time.">
      <ErrorBox message={error} />
      <form onSubmit={add} className="card grid items-end gap-3 sm:grid-cols-[9rem_7rem_7rem_1fr_auto]">
        <div><label className="label" htmlFor="tt-day">Day</label><select id="tt-day" className="input" value={f.weekday} onChange={(e) => setF({ ...f, weekday: Number(e.target.value) })}>{DAYS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div><label className="label" htmlFor="tt-start">From</label><input id="tt-start" type="time" required className="input" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></div>
        <div><label className="label" htmlFor="tt-end">To</label><input id="tt-end" type="time" required className="input" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></div>
        <div><label className="label" htmlFor="tt-title">Class</label><input id="tt-title" required minLength={2} maxLength={60} className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Data Structures" /></div>
        <button className="btn-primary" disabled={busy}>Add</button>
      </form>
      {slots.length === 0 && <p className="text-sm text-slate-500">No classes yet. Add your first one above.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {DAYS.map(([k, label]) => {
          const day = slots.filter((s) => s.weekday === k);
          if (day.length === 0) return null;
          return (
            <section key={k} className="card space-y-2">
              <h2 className="text-sm font-semibold text-slate-900">{label}</h2>
              <ul className="divide-y divide-slate-100 text-sm">
                {day.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 py-1.5">
                    <span><b>{s.start} - {s.end}</b> <span className="text-slate-600">{s.title}</span></span>
                    <button className="btn-ghost btn-sm text-red-600" onClick={() => remove(s.id)} aria-label={`Remove ${s.title}`}><Trash2 className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <FreeTimeEvents />
    </DashboardShell>
  );
}
