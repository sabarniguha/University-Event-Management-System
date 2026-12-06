import { useAuth } from '../../context/AuthContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import PersonalCalendar from '../../components/events/PersonalCalendar.jsx';
import SavedEventsList from '../../components/events/SavedEventsList.jsx';
import CalendarSubscribe from '../../components/events/CalendarSubscribe.jsx';

export default function MyCalendar() {
  const { user } = useAuth();
  const student = user?.role === 'STUDENT';
  return (
    <DashboardShell
      title={student ? 'My calendar' : 'Campus calendar'}
      subtitle={student ? 'Your registered, waitlisted and saved events in one place. Save events from their page with the Save button.' : 'Every event on campus by day. Red warnings mark events at the same venue at the same time.'}
    >
      <PersonalCalendar />
      {student && <CalendarSubscribe />}
      {student && (
        <section aria-labelledby="saved-title">
          <h2 id="saved-title" className="mb-3 font-semibold text-slate-900">Saved events</h2>
          <SavedEventsList />
        </section>
      )}
    </DashboardShell>
  );
}
