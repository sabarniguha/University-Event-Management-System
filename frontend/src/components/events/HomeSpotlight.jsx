import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Star, Timer } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import EventCard from './EventCard.jsx';
import MonthCalendar from './MonthCalendar.jsx';
import { CardSkeletons, EmptyState } from '../common/Ui.jsx';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { fmtDate } from '../../utils/format.js';

// Extra tabs for the home page: quick filters, top-rated events and a calendar, plus a countdown to the next event.
const TABS = [
  { key: 'today', label: 'Today', path: '/events', params: { date: 'today', sort: 'upcoming', limit: 6 }, empty: 'Nothing is on today. Try This week.', all: '/events?date=today' },
  { key: 'week', label: 'This week', path: '/events', params: { date: 'week', sort: 'upcoming', limit: 6 }, empty: 'No events in the next 7 days yet.', all: '/events?date=week' },
  { key: 'free', label: 'Free events', path: '/events', params: { price: 'free', sort: 'upcoming', limit: 6 }, empty: 'No free events right now.', all: '/events?price=free' },
  { key: 'online', label: 'Online', path: '/events', params: { mode: 'ONLINE', sort: 'upcoming', limit: 6 }, empty: 'No online events right now.', all: '/events?mode=ONLINE' },
  { key: 'top', label: 'Top rated', path: '/home/top-rated', params: undefined, empty: 'Ratings appear here after students review events they attended.', all: '/events?scope=all' },
  { key: 'calendar', label: 'Calendar' },
];

const left = (ms) => {
  const m = Math.max(0, Math.floor(ms / 60000)); const d = Math.floor(m / 1440); const h = Math.floor((m % 1440) / 60);
  return d > 0 ? `${d} day${d === 1 ? '' : 's'} ${h} h` : h > 0 ? `${h} h ${m % 60} min` : `${m} min`;
};

function Countdown() {
  const { data } = useFetch('/events', { sort: 'upcoming', limit: 1 });
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const e = data?.events?.[0];
  if (!e) return null;
  const start = new Date(e.startsAt).getTime();
  const running = start <= now;
  return (
    <Link to={`/events/${e.id}`} className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900 hover:bg-brand-100">
      <span className="flex items-center gap-2 font-semibold"><Timer className="h-4 w-4" /> {running ? 'Happening now' : 'Next up'}: {e.title}</span>
      <span>{running ? `Started ${fmtDate(e.startsAt)}` : `Starts in ${left(start - now)} · ${fmtDate(e.startsAt)}`}</span>
    </Link>
  );
}

function Panel({ tab }) {
  const { data, loading } = useFetch(tab.path, tab.params);
  if (loading) return <CardSkeletons count={3} />;
  const events = data?.events || [];
  if (events.length === 0) return <EmptyState icon={CalendarCheck} title="Nothing here yet">{tab.empty}</EmptyState>;
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((e) => (
          <div key={e.id} className="relative">
            {e.rating && <span className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-xs font-semibold text-amber-600 shadow"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {e.rating.average} ({e.rating.count})</span>}
            <EventCard event={e} />
          </div>
        ))}
      </div>
      <p className="mt-4 text-right"><Link to={tab.all} className="text-sm font-medium text-brand-700 hover:underline">See all</Link></p>
    </>
  );
}

export default function HomeSpotlight() {
  const { t } = useLanguage();
  const [key, setKey] = useState('week');
  const tab = TABS.find((x) => x.key === key);
  return (
    <section className="py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{t('Find your event')}</h2>
        <p className="mb-5 mt-1 text-slate-500">{t('Jump straight to what suits you')}</p>
        <Countdown />
        <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Event shortcuts">
          {TABS.map((x) => (
            <button key={x.key} role="tab" aria-selected={key === x.key} onClick={() => setKey(x.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${key === x.key ? 'bg-brand-600 text-white shadow' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}>{t(x.label)}</button>
          ))}
        </div>
        {tab.key === 'calendar' ? <MonthCalendar /> : <Panel key={tab.key} tab={tab} />}
      </div>
    </section>
  );
}
