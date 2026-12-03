import { Link } from 'react-router-dom';
import { Bookmark, BookmarkX, CalendarDays, MapPin } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import { EmptyState, Loader } from '../common/Ui.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

// Every event the student saved, soonest first, with a button to remove it.
export default function SavedEventsList() {
  const toast = useToast();
  const { data, loading, reload } = useFetch('/saved');
  const events = data?.events || [];
  const remove = async (id) => {
    try { await api.delete(`/saved/event/${id}`); toast.success('Removed from saved events'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  if (loading && !data) return <Loader />;
  if (events.length === 0) {
    return <EmptyState icon={Bookmark} title="No saved events yet">Press the Save button on any event page and it will be listed here.</EmptyState>;
  }
  const now = Date.now();
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {events.map((e) => {
        const past = new Date(e.endsAt).getTime() < now;
        return (
          <li key={e.id} className={`card flex flex-col gap-2 ${past ? 'opacity-60' : ''}`}>
            <div className="flex items-start justify-between gap-2">
              <Link to={`/events/${e.id}`} className="font-semibold text-slate-900 hover:text-brand-600">{e.title}</Link>
              <button onClick={() => remove(e.id)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600" aria-label={`Remove ${e.title} from saved events`} title="Remove from saved"><BookmarkX className="h-4 w-4" /></button>
            </div>
            <p className="flex items-center gap-1 text-sm text-slate-600"><CalendarDays className="h-4 w-4" /> {fmtDate(e.startsAt)}{past && ' (finished)'}</p>
            <p className="flex items-center gap-1 text-sm text-slate-600"><MapPin className="h-4 w-4" /> {e.mode === 'ONLINE' ? 'Online' : e.venue || 'Venue to be announced'}</p>
            <p className="text-xs text-slate-500">{e.category}</p>
          </li>
        );
      })}
    </ul>
  );
}
