import useFetch from '../../hooks/useFetch.js';
import { Section, Table, num } from './ReportParts.jsx';

// Extra section in the event report (before the AI insights). Shows nothing unless the organiser entered budget lines.
export default function BudgetSection({ eventId }) {
  const { data } = useFetch(`/budget/event/${eventId}`);
  if (!data || data.items.length === 0) return null;
  const t = data.totals;
  return (
    <Section title="Budget" note={`Income ₹${num(t.totalIncome)} (fees ₹${num(t.feeIncome)}, sponsors ₹${num(t.sponsorIncome)}, other ₹${num(t.otherIncome)}) against expenses ₹${num(t.totalExpenses)}: ${t.net >= 0 ? 'surplus' : 'deficit'} of ₹${num(Math.abs(t.net))}.${data.costPerAttendee !== null ? ` Cost per registered attendee ₹${num(data.costPerAttendee)}.` : ''}`}>
      <Table head={['Type', 'Category', 'Description', 'Amount (INR)']}>
        {data.items.map((i) => <tr key={i.id}><td>{i.kind === 'INCOME' ? 'Income' : 'Expense'}</td><td>{i.category}</td><td className="font-medium text-slate-900">{i.label}</td><td>{num(i.amount)}</td></tr>)}
      </Table>
    </Section>
  );
}
