import { Hourglass } from 'lucide-react';
import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, EmptyState, ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { fmtDate } from '../../utils/format.js';

// Every capsule I have sealed: delivered ones show the note, sealed ones only when they will arrive.
export default function TimeCapsules() {
  const { data, loading, error } = useFetch('/capsules/mine');
  return (
    <DashboardShell title="Time capsules" subtitle="Notes you wrote to yourself at events. Each one is delivered about a month after the event ends.">
      <ErrorBox message={error} />
      {loading && <Loader />}
      {data && data.capsules.length === 0 && <EmptyState icon={Hourglass} title="No capsules yet">Open an event you are registered for and seal a note to your future self.</EmptyState>}
      <div className="space-y-3">
        {(data?.capsules || []).map((c) => (
          <div key={c.id} className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link to={`/events/${c.event?.id}`} className="font-medium text-slate-900 hover:text-brand-600">{c.event?.title}</Link>
              <Badge tone={c.delivered ? 'green' : 'yellow'}>{c.delivered ? 'Delivered' : 'Sealed'}</Badge>
            </div>
            {c.delivered
              ? <p className="mt-2 text-sm text-slate-700">&ldquo;{c.message}&rdquo;</p>
              : <p className="mt-2 text-sm text-slate-500">Sealed until {fmtDate(c.deliverAt)}. Nobody can read it before then, not even you.</p>}
          </div>
        ))}
      </div>
    </DashboardShell>
  );
}
