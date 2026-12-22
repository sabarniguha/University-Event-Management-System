import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { ErrorBox, Loader } from '../../components/common/Ui.jsx';

const Stat = ({ n, label }) => <div className="card text-center"><p className="text-2xl font-bold text-slate-900">{n}</p><p className="text-xs text-slate-500">{label}</p></div>;

// Campus-wide totals from the green logs organisers fill in.
export default function GreenCampus() {
  const { data, loading, error } = useFetch('/green/campus');
  if (loading) return <Loader />;
  return (
    <DashboardShell title="Green Campus" subtitle="What our events have done for the environment, from logs filled in by organisers.">
      <ErrorBox message={error} />
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat n={`${data.recycledKg} kg`} label="Recycled" />
            <Stat n={`${data.foodDonatedKg} kg`} label="Food given away" />
            <Stat n={data.reusableCups} label="Reusable cups used" />
            <Stat n={data.events} label="Events logged" />
          </div>
          <section className="card space-y-2">
            <h2 className="text-sm font-semibold text-slate-900">Greenest events</h2>
            {data.top.length === 0 ? <p className="text-sm text-slate-500">No event has logged a green score yet.</p> : (
              <ol className="divide-y divide-slate-100 text-sm">{data.top.map((e, i) => <li key={e.id} className="flex justify-between py-1.5"><span>{i + 1}. <Link className="text-brand-700 hover:underline" to={`/events/${e.id}`}>{e.title}</Link></span><b>{e.score}/100</b></li>)}</ol>
            )}
          </section>
        </>
      )}
    </DashboardShell>
  );
}
