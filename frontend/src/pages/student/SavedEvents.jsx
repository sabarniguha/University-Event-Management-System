import DashboardShell from '../../components/DashboardShell.jsx';
import SavedEventsList from '../../components/events/SavedEventsList.jsx';

export default function SavedEvents() {
  return (
    <DashboardShell title="Saved events" subtitle="Events you saved to come back to. See them by date on My Calendar.">
      <SavedEventsList />
    </DashboardShell>
  );
}
