import { Link } from 'react-router-dom';
import { Gavel } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, EmptyState, ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { fmtDate } from '../../utils/format.js';

const TONE = { SETUP: 'gray', OPEN: 'green', PUBLISHED: 'blue' };
const WORDS = { SETUP: 'Not open yet', OPEN: 'Scoring open', PUBLISHED: 'Finished' };

// Events where I am a judge.
export default function JudgingHome() {
  const { data, loading, error } = useFetch('/judging/mine');
  if (loading) return <Loader />;
  const events = data?.events || [];
  return (
    <DashboardShell title="Judging" subtitle="Events where you have been asked to score the entries.">
      <ErrorBox message={error} />
      {events.length === 0 ? <EmptyState icon={Gavel} title="You are not judging anything">When an organiser adds you as a judge, the event shows up here and you get a notification.</EmptyState> : (
        <ul className="space-y-3">
          {events.map((e) => (
            <li key={e.id} className="card flex flex-wrap items-center justify-between gap-3">
              <div><p className="font-medium text-slate-900">{e.title}</p><p className="text-xs text-slate-500">{fmtDate(e.startsAt)} - {e.venue}</p></div>
              <div className="flex items-center gap-3"><Badge tone={TONE[e.status]}>{WORDS[e.status]}</Badge>
                <Link to={`/judging/${e.id}`} className="btn-primary btn-sm">{e.status === 'OPEN' ? 'Score entries' : 'Open'}</Link></div>
            </li>
          ))}
        </ul>
      )}
    </DashboardShell>
  );
}
