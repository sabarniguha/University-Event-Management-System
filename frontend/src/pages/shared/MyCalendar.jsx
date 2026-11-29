import { useAuth } from '../../context/AuthContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import PersonalCalendar from '../../components/events/PersonalCalendar.jsx';

export default function MyCalendar() {
  const { user } = useAuth();
  const student = user?.role === 'STUDENT';
  return (
    <DashboardShell
      title={student ? 'My calendar' : 'Campus calendar'}
      subtitle={student ? 'Your registered, waitlisted and saved events in one place. Save events from their page with the Save button.' : 'Every event on campus by day. Red warnings mark events at the same venue at the same time.'}
    >
      <PersonalCalendar />
    </DashboardShell>
  );
}
