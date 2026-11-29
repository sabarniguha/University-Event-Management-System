import DashboardShell from '../../components/DashboardShell.jsx';
import ProgressAnalysis from '../../components/analytics/ProgressAnalysis.jsx';

export default function OrganizerProgress() {
  return (
    <DashboardShell title="Progress analysis" subtitle="How your events are doing over time: registrations, attendance, income and ratings.">
      <ProgressAnalysis />
    </DashboardShell>
  );
}
