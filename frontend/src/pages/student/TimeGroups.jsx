import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { errMsg } from '../../utils/format.js';

const fmt = (d) => new Date(d).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function Fits({ id }) {
  const { data } = useFetch(`/time-groups/${id}/fits`);
  if (!data) return <p className="text-xs text-slate-500">Checking…</p>;
  return (
    <div className="space-y-1">
      <p className="text-xs text-slate-500">{data.withTimetable} of {data.members} members have added a timetable. Only class times are used, never class names.</p>
      {data.events.length === 0 ? <p className="text-sm text-slate-500">No upcoming event suits everyone right now.</p> : (
        <ul className="divide-y divide-slate-100 text-sm">
          {data.events.map((e) => <li key={e.id} className="py-1.5"><Link className="font-medium text-brand-700 hover:underline" to={`/events/${e.id}`}>{e.title}</Link> <span className="text-slate-500">{fmt(e.startsAt)} · {e.venue}</span></li>)}
        </ul>
      )}
    </div>
  );
}

// Friends join a group with a code; the page shows upcoming events that clash with nobody's classes.
export default function TimeGroups() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/time-groups');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [open, setOpen] = useState(null);
  if (loading) return <Loader />;
  const run = async (fn, ok) => { try { await fn(); toast.success(ok); reload(); } catch (e) { toast.error(errMsg(e)); } };

  return (
    <DashboardShell title="Friends' Free Time" subtitle="Make a group, share the code with friends, and find events that fit everyone's classes. Friends only see who is in the group, not your classes.">
      <ErrorBox message={error} />
      <div className="grid gap-3 sm:grid-cols-2">
        <form className="card flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post('/time-groups', { name }); setName(''); }, 'Group created.'); }}>
          <div className="flex-1"><label className="label" htmlFor="tg-name">New group</label><input id="tg-name" required minLength={2} maxLength={40} className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Hostel gang" /></div>
          <button className="btn-primary">Create</button>
        </form>
        <form className="card flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post('/time-groups/join', { code }); setCode(''); }, 'Joined the group.'); }}>
          <div className="flex-1"><label className="label" htmlFor="tg-code">Join with a code</label><input id="tg-code" required maxLength={6} className="input uppercase" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 characters" /></div>
          <button className="btn-outline">Join</button>
        </form>
      </div>
      {data?.groups.length === 0 && <p className="text-sm text-slate-500">You are not in any group yet.</p>}
      {data?.groups.map((g) => (
        <section key={g.id} className="card space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="font-semibold text-slate-900">{g.name}</h2><p className="text-xs text-slate-500">Code <b className="font-mono tracking-widest">{g.code}</b> · {g.members.map((m) => m.name).join(', ')}</p></div>
            <div className="flex gap-2">
              <button className="btn-outline btn-sm" onClick={() => setOpen(open === g.id ? null : g.id)}>{open === g.id ? 'Hide' : 'Find events'}</button>
              <button className="btn-ghost btn-sm text-red-600" onClick={() => window.confirm('Leave this group?') && run(() => api.delete(`/time-groups/${g.id}/leave`), 'You left the group.')}>Leave</button>
            </div>
          </div>
          {open === g.id && <Fits id={g.id} />}
        </section>
      ))}
    </DashboardShell>
  );
}
