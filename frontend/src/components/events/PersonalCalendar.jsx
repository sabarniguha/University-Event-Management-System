import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { Badge } from '../common/Ui.jsx';
import { fmtTime } from '../../utils/format.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const keyOf = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const KIND = {
  registered: ['Registered', 'bg-emerald-500'], waitlisted: ['Waitlisted', 'bg-amber-500'], saved: ['Saved', 'bg-sky-500'],
  hosting: ['Hosting', 'bg-brand-600'], 'co-organising': ['Co-organising', 'bg-purple-500'], event: ['Event', 'bg-slate-400'],
};

// A month grid for the signed-in person. Students see registered, waitlisted and saved events (with time conflicts flagged);
// organisers and admins see every event, with clashes at the same venue flagged so busy and quiet weeks are easy to spot.
export default function PersonalCalendar() {
  const today = new Date();
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState(keyOf(today));
  const params = useMemo(() => ({ from: ymd(new Date(month.getFullYear(), month.getMonth(), 0)), to: ymd(new Date(month.getFullYear(), month.getMonth() + 1, 2)) }), [month]);
  const { data, loading, error } = useFetch('/saved/calendar', params);

  const byDay = useMemo(() => {
    const m = new Map();
    for (const e of data?.items || []) {
      // an event spanning several days shows on each of them
      const s = new Date(e.startsAt); const end = new Date(e.endsAt);
      for (let d = new Date(s.getFullYear(), s.getMonth(), s.getDate()); d <= end && m.size < 5000; d.setDate(d.getDate() + 1)) {
        const k = keyOf(d); m.set(k, [...(m.get(k) || []), e]);
      }
    }
    return m;
  }, [data]);

  const first = month.getDay();
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  const shift = (n) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const list = byDay.get(picked) || [];
  const inMonth = (data?.items || []).filter((e) => { const s = new Date(e.startsAt); return s.getMonth() === month.getMonth() && s.getFullYear() === month.getFullYear(); });
  const clashes = inMonth.filter((e) => e.clash).length;
  const label = data?.mode === 'time' ? 'time conflict' : 'venue clash';

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      <div className="card">
        <div className="mb-3 flex items-center justify-between">
          <button className="btn-outline btn-sm" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button>
          <h2 className="font-semibold text-slate-900">{month.toLocaleDateString([], { month: 'long', year: 'numeric' })}{loading && <span className="ml-2 text-xs font-normal text-slate-400">loading...</span>}</h2>
          <button className="btn-outline btn-sm" onClick={() => shift(1)} aria-label="Next month"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <p className="mb-2 text-xs text-slate-500">{inMonth.length} event{inMonth.length === 1 ? '' : 's'} this month{clashes > 0 ? ` · ${clashes} with a ${label}` : ''}{inMonth.length === 0 && !loading ? ' · a quiet month' : ''}</p>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500">{DAYS.map((d) => <div key={d}>{d}</div>)}</div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (!d) return <div key={`b${i}`} />;
            const k = keyOf(d); const items = byDay.get(k) || []; const n = items.length;
            const isToday = k === keyOf(today); const sel = k === picked;
            return (
              <button key={k} onClick={() => setPicked(k)} aria-label={`${d.toDateString()}, ${n} event${n === 1 ? '' : 's'}`}
                className={`flex h-14 flex-col items-center justify-start rounded-lg border p-1 text-sm transition sm:h-20 ${sel ? 'border-brand-500 bg-brand-50' : 'border-slate-100 hover:bg-slate-50'} ${isToday ? 'font-bold text-brand-600' : 'text-slate-700'}`}>
                <span>{d.getDate()}</span>
                {n > 0 && (
                  <span className="mt-1 flex flex-wrap items-center justify-center gap-0.5">
                    {items.slice(0, 3).map((e) => <span key={e.id} className={`h-2 w-2 rounded-full ${(KIND[e.kind] || KIND.event)[1]}`} />)}
                    {n > 3 && <span className="text-[10px] text-slate-500">+{n - 3}</span>}
                    {items.some((e) => e.clash) && <AlertTriangle className="h-3 w-3 text-red-500" aria-label={label} />}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
          {Object.entries(KIND).filter(([k]) => (data?.items || []).some((e) => e.kind === k)).map(([k, [name, dot]]) => <span key={k} className="flex items-center gap-1"><span className={`h-2 w-2 rounded-full ${dot}`} />{name}</span>)}
        </div>
      </div>
      <div className="card">
        <h3 className="mb-2 font-semibold text-slate-900">Events on this day</h3>
        {list.length === 0 ? <p className="text-sm text-slate-500">Nothing on this day.</p> : (
          <ul className="divide-y divide-slate-100">
            {list.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <Link to={`/events/${e.id}`} className="font-medium text-slate-900 hover:text-brand-600">{e.title}</Link>
                  <p className="text-xs text-slate-500">{fmtTime(e.startsAt)} to {fmtTime(e.endsAt)} · {e.mode === 'ONLINE' ? 'Online' : e.venue || 'Venue to be announced'} · {e.category}</p>
                  {e.clash && <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-red-600"><AlertTriangle className="h-3 w-3" /> {data?.mode === 'time' ? 'Overlaps another event on your calendar' : 'Another event is at this venue at the same time'}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-2">{e.kind !== 'event' && <Badge tone="gray">{KIND[e.kind][0]}</Badge>}{e.status !== 'PUBLISHED' && <Badge>{e.status}</Badge>}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
