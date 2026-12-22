import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { fmtDate } from '../../utils/format.js';

// Thank-yous other people sent this student.
export default function Kudos() {
  const { data, loading, error } = useFetch('/kudos/me');
  if (loading) return <Loader />;
  return (
    <DashboardShell title="My Kudos" subtitle="Thank-yous people sent you after events. Send your own from an event page once you have been checked in.">
      <ErrorBox message={error} />
      {data && data.kudos.length === 0 && <p className="text-sm text-slate-500">No kudos yet. Go to events, help someone out, and they may thank you.</p>}
      {data && data.kudos.length > 0 && (
        <section className="card space-y-2">
          <h2 className="text-sm font-semibold text-slate-900">{data.total} thank-you{data.total === 1 ? '' : 's'}</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {data.kudos.map((k) => (
              <li key={k.id} className="py-2"><p className="text-slate-800">"{k.message}"</p><p className="text-xs text-slate-500">{k.from} at <Link className="text-brand-700 hover:underline" to={`/events/${k.event.id}`}>{k.event.title}</Link> · {fmtDate(k.createdAt)}</p></li>
            ))}
          </ul>
        </section>
      )}
    </DashboardShell>
  );
}
