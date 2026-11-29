import DashboardShell from '../../components/DashboardShell.jsx';
import ProgressAnalysis from '../../components/analytics/ProgressAnalysis.jsx';

export default function AdminProgress() {
  return (
    <DashboardShell title="Progress analysis" subtitle="How the whole platform is growing: users, events, registrations, attendance and income.">
      <ProgressAnalysis />
    </DashboardShell>
  );
}
