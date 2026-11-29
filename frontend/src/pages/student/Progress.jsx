import DashboardShell from '../../components/DashboardShell.jsx';
import ProgressAnalysis from '../../components/analytics/ProgressAnalysis.jsx';

export default function StudentProgress() {
  return (
    <DashboardShell title="My progress" subtitle="How you are doing over time: events attended, certificates and volunteering.">
      <ProgressAnalysis />
    </DashboardShell>
  );
}
