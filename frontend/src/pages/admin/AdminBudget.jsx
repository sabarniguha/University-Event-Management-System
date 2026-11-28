import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { EmptyState, ErrorBox, StatCard } from '../../components/common/Ui.jsx';
import { fmtDate } from '../../utils/format.js';

const rs = (n) => `${n < 0 ? '-' : ''}₹${Math.abs(Number(n) || 0).toLocaleString('en-IN')}`;

// Admin: income, sponsors and spend across every event that has a budget or paid fees.
export default function AdminBudget() {
  const { data, error } = useFetch('/budget/overview');
  return (
    <DashboardShell title="Event budgets" subtitle="Income, sponsorship and spending across events, from organisers' budget lines and paid fees.">
      <ErrorBox message={error} />
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-4">
            <StatCard label="Total income" value={rs(data.totals.income)} tone="green" />
            <StatCard label="Sponsorship" value={rs(data.totals.sponsors)} />
            <StatCard label="Total spent" value={rs(data.totals.expenses)} tone="yellow" />
            <StatCard label="Net" value={rs(data.totals.net)} tone={data.totals.net >= 0 ? 'green' : 'red'} />
          </div>
          <section className="card">
            {data.events.length === 0 ? <EmptyState>No budgets yet. Organisers add them from each event's Budget page.</EmptyState> : (
              <div className="overflow-x-auto"><table className="min-w-full text-sm">
                <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">Event</th><th>Organiser</th><th className="text-right">Income</th><th className="text-right">Sponsors</th><th className="text-right">Spent</th><th className="text-right">Net</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.events.map((e) => (
                    <tr key={e.eventId}>
                      <td className="py-2"><Link to={`/organizer/events/${e.eventId}/budget`} className="font-medium text-brand-700 hover:underline">{e.title}</Link><p className="text-xs text-slate-400">{fmtDate(e.startsAt)}</p></td>
                      <td>{e.organizer}</td><td className="text-right">{rs(e.totalIncome)}</td><td className="text-right">{rs(e.sponsorIncome)}</td><td className="text-right">{rs(e.totalExpenses)}</td>
                      <td className={`text-right font-semibold ${e.net < 0 ? 'text-red-600' : 'text-green-700'}`}>{rs(e.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
          </section>
        </>
      )}
    </DashboardShell>
  );
}
