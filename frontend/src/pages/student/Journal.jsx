import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { fmtDate } from '../../utils/format.js';

// Every private note the student has written about events.
export default function Journal() {
  const { data, loading, error } = useFetch('/journal');
  if (loading) return <Loader />;
  return (
    <DashboardShell title="My Journal" subtitle="Your private notes from events. Write them on an event page once it has started.">
      <ErrorBox message={error} />
      {data && data.notes.length === 0 && <p className="text-sm text-slate-500">No notes yet.</p>}
      <div className="space-y-3">
        {data?.notes.map((n) => (
          <section key={n.id} className="card space-y-1">
            <Link className="font-semibold text-brand-700 hover:underline" to={`/events/${n.event.id}`}>{n.event.title}</Link>
            <p className="text-xs text-slate-500">{fmtDate(n.event.startsAt)} · updated {fmtDate(n.updatedAt)}</p>
            <p className="whitespace-pre-wrap text-sm text-slate-700">{n.text}</p>
          </section>
        ))}
      </div>
    </DashboardShell>
  );
}
