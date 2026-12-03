import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Gift } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { DataTable, EmptyState, ErrorBox } from '../../components/common/Ui.jsx';
import { fmtDate } from '../../utils/format.js';

// Who won what in lucky draws. Admins see every draw; an organiser sees only the draws they ran themselves.
export default function PrizeWinners() {
  const { data, loading, error } = useFetch('/draws/winners');
  const [q, setQ] = useState('');
  const all = data?.scope === 'all';
  const term = q.trim().toLowerCase();
  const rows = (data?.winners || []).filter((w) => !term || [w.name, w.email, w.prize, w.eventTitle, w.department, w.studentId].some((v) => String(v || '').toLowerCase().includes(term)));
  const cols = ['Prize', 'Winner', 'Contact', 'Department / ID', 'Event', ...(all ? ['Issued by'] : []), 'Date'];

  return (
    <DashboardShell title="Prize winners" subtitle={all ? 'Every lucky-draw winner across all events.' : 'Winners of the lucky draws you ran. Other organisers cannot see these details.'}>
      <ErrorBox message={error} />
      <input className="input max-w-sm" placeholder="Search by name, email, prize or event" aria-label="Search winners" value={q} onChange={(e) => setQ(e.target.value)} />
      <DataTable columns={cols} loading={loading && !data}
        empty={rows.length === 0 ? <EmptyState icon={Gift} title="No winners yet">Run a lucky draw from an event page, and the winners will be listed here.</EmptyState> : null}>
        {rows.map((w) => (
          <tr key={w.id}>
            <td className="td font-medium text-slate-900">🎁 {w.prize}</td>
            <td className="td">{w.name}</td>
            <td className="td text-sm text-slate-600">{w.email}{w.phone && <><br />{w.phone}</>}</td>
            <td className="td text-sm text-slate-600">{[w.department, w.studentId].filter(Boolean).join(' · ') || '-'}</td>
            <td className="td"><Link to={`/events/${w.eventId}`} className="text-brand-600 hover:underline">{w.eventTitle}</Link></td>
            {all && <td className="td text-sm text-slate-600">{w.issuedBy}</td>}
            <td className="td text-sm text-slate-500">{fmtDate(w.wonAt)}</td>
          </tr>
        ))}
      </DataTable>
    </DashboardShell>
  );
}
