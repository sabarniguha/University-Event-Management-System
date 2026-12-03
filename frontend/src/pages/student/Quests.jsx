import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, Flame, Target } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { ErrorBox, Loader } from '../../components/common/Ui.jsx';

const fmt = (d) => new Date(d).toLocaleDateString([], { day: 'numeric', month: 'short' });
const daysLeft = (end) => Math.max(0, Math.ceil((new Date(end) - Date.now()) / 86400000));

// Weekly campus quests: five small goals each week. Finish 3 to win the week; win weeks in a row to build a streak.
export default function Quests() {
  const { data: d, loading, error } = useFetch('/quests');
  const week = d?.thisWeek;
  const pct = week ? Math.min(100, Math.round((week.done / d.goal) * 100)) : 0;
  const won = week && week.done >= d.goal;

  return (
    <DashboardShell title="Weekly quests" subtitle="Five small goals every week. Finish any 3 to win the week, and keep winning to grow your streak.">
      <ErrorBox message={error} />
      {loading && !d ? <Loader /> : week && (
        <>
          <div className={`card flex flex-wrap items-center justify-between gap-4 ${won ? 'border-emerald-300 bg-emerald-50' : ''}`}>
            <div>
              <p className="flex items-center gap-2 text-sm text-slate-500"><Target className="h-4 w-4" /> This week, {fmt(week.startsAt)} to {fmt(new Date(new Date(week.endsAt).getTime() - 1))}</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{won ? 'Week won! 🎉' : `${week.done} of ${d.goal} quests done`}</p>
              <p className="text-sm text-slate-600">{won ? 'Extra quests are just for fun.' : `${daysLeft(week.endsAt)} day${daysLeft(week.endsAt) === 1 ? '' : 's'} left. Finish ${d.goal - week.done} more to win the week.`}</p>
            </div>
            <div className="text-center">
              <p className="flex items-center justify-center gap-1 text-3xl font-extrabold text-orange-500"><Flame className="h-7 w-7" /> {d.streak}</p>
              <p className="text-xs text-slate-500">week{d.streak === 1 ? '' : 's'} in a row</p>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Quest progress this week"><div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${pct}%` }} /></div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {week.quests.map((q) => (
              <div key={q.key} className={`card flex items-start gap-3 ${q.done ? 'border-emerald-300' : ''}`}>
                {q.done ? <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-500" /> : <Circle className="mt-0.5 h-6 w-6 shrink-0 text-slate-300" />}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">{q.title}</p>
                  <p className="text-sm text-slate-600">{q.text}</p>
                  <p className="mt-1 text-xs text-slate-500">{q.have} / {q.target}</p>
                </div>
                {!q.done && <Link to={q.link} className="btn-outline btn-sm shrink-0">Go</Link>}
              </div>
            ))}
          </div>

          <div className="card">
            <h2 className="mb-2 font-semibold text-slate-900">Previous weeks</h2>
            <ul className="divide-y divide-slate-100 text-sm">
              {d.history.map((h) => (
                <li key={h.startsAt} className="flex items-center justify-between py-2">
                  <span className="text-slate-700">Week of {fmt(h.startsAt)}</span>
                  <span className={h.won ? 'font-medium text-emerald-600' : 'text-slate-500'}>{h.done} of 5 quests{h.won ? ' · won' : ''}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </DashboardShell>
  );
}
