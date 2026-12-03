import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Lightbulb, Sun } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { EmptyState, ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { BarsChart } from '../../components/charts/Charts.jsx';

const pretty = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });

// Plans the best day and time to host, from what has worked on this campus in the last 12 months.
export default function BestTime() {
  const [category, setCategory] = useState('');
  const { data, loading, error } = useFetch('/planner/best-time', category ? { category } : undefined);
  const d = data;
  const thin = d && d.basedOn < 5;

  return (
    <DashboardShell title="Best time to host" subtitle="Which days and times have brought the most students on this campus, and which upcoming dates look good for your next event.">
      <ErrorBox message={error} />
      <label className="flex items-center gap-2 text-sm text-slate-600">
        Kind of event
        <select className="input !w-auto py-1" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="">All events</option>
          {(d?.categories || []).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>

      {loading && !d ? <Loader /> : d && (
        <>
          {thin && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Only {d.basedOn} finished event{d.basedOn === 1 ? '' : 's'} to learn from{category ? ` in ${category}` : ''}. Treat the advice as a rough guide, and try "All events" for a bigger picture.</p>}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="card">
              <p className="flex items-center gap-2 text-sm text-slate-500"><CalendarClock className="h-4 w-4" /> Best day of the week</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{d.bestWeekday ? d.bestWeekday.label : 'Not enough data yet'}</p>
              {d.bestWeekday && <p className="text-sm text-slate-600">{d.bestWeekday.avgRegistrations} registrations on average{d.bestWeekday.showUpRate !== null ? `, ${d.bestWeekday.showUpRate}% showed up` : ''}</p>}
            </div>
            <div className="card">
              <p className="flex items-center gap-2 text-sm text-slate-500"><Sun className="h-4 w-4" /> Best time of day</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{d.bestSlot ? d.bestSlot.label : 'Not enough data yet'}</p>
              {d.bestSlot && <p className="text-sm text-slate-600">{d.bestSlot.avgRegistrations} registrations on average{d.bestSlot.showUpRate !== null ? `, ${d.bestSlot.showUpRate}% showed up` : ''}</p>}
            </div>
          </div>

          <div className="card">
            <h2 className="mb-1 flex items-center gap-2 font-semibold text-slate-900"><Lightbulb className="h-5 w-5 text-amber-500" /> Good dates in the next 4 weeks</h2>
            <p className="mb-3 text-xs text-slate-500">Ranked by how well that weekday has done, with a penalty for days that already have events.</p>
            {d.suggestions.length === 0 ? <EmptyState icon={CalendarClock} title="No suggestions yet">Host a few events first and suggestions will appear here.</EmptyState> : (
              <ol className="divide-y divide-slate-100">
                {d.suggestions.map((s, i) => (
                  <li key={s.date} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div><p className="font-medium text-slate-900">{i + 1}. {pretty(s.date)}</p><p className="text-xs text-slate-500">{s.reason}</p></div>
                    <Link to="/organizer/events/new" className="btn-outline btn-sm">Plan an event</Link>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <BarsChart title="Average registrations by day" subtitle="Last 12 months" data={d.weekdays.map((w) => ({ label: w.label.slice(0, 3), count: w.avgRegistrations }))} name="Registrations" />
            <BarsChart title="Average registrations by time of day" subtitle="Last 12 months" data={d.slots.map((s) => ({ label: s.label.split(' ')[0], count: s.avgRegistrations }))} name="Registrations" />
          </div>
          <p className="text-xs text-slate-500">Based on {d.basedOn} finished event{d.basedOn === 1 ? '' : 's'}. Days and times with fewer than 2 past events are not ranked. Times are India time.</p>
        </>
      )}
    </DashboardShell>
  );
}
