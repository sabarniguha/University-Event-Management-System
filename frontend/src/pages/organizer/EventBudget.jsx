import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { ErrorBox, Loader, StatCard } from '../../components/common/Ui.jsx';
import { errMsg } from '../../utils/format.js';

const rs = (n) => `${n < 0 ? '-' : ''}₹${Math.abs(Number(n) || 0).toLocaleString('en-IN')}`;
const EMPTY = { kind: 'EXPENSE', category: '', label: '', amount: '', note: '' };

// Organiser / admin: sponsors, other income and expenses for one event, with the net result.
export default function EventBudget() {
  const { id } = useParams();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(`/budget/event/${id}`);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value, ...(k === 'kind' ? { category: '' } : {}) }));

  const add = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.post(`/budget/event/${id}`, { ...form, category: form.category || data.categories[form.kind][0], note: form.note || null }); setForm({ ...EMPTY, kind: form.kind }); reload(); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const remove = async (itemId) => {
    try { await api.delete(`/budget/event/${id}/${itemId}`); reload(); } catch (err) { toast.error(errMsg(err)); }
  };

  if (loading) return <Loader />;
  const t = data?.totals;
  return (
    <DashboardShell title={`Budget: ${data?.event?.title || ''}`} subtitle="Track sponsor money, other income and what you spent. Fee income from online payments is added automatically."
      actions={<Link to={`/organizer/events/${id}/registrations`} className="btn-outline">Back to registrations</Link>}>
      <ErrorBox message={error} />
      {t && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Income" value={rs(t.totalIncome)} tone="green" hint={`Fees ${rs(t.feeIncome)}, sponsors ${rs(t.sponsorIncome)}, other ${rs(t.otherIncome)}`} />
            <StatCard label="Expenses" value={rs(t.totalExpenses)} tone="yellow" />
            <StatCard label={t.net >= 0 ? 'Surplus' : 'Deficit'} value={rs(t.net)} tone={t.net >= 0 ? 'green' : 'red'} />
            <StatCard label="Cost per attendee" value={data.costPerAttendee === null ? '-' : rs(data.costPerAttendee)} hint={`${data.registered} registered`} />
          </div>

          <form onSubmit={add} className="card grid gap-3 sm:grid-cols-6">
            <div><label className="label" htmlFor="bk">Type</label>
              <select id="bk" className="input" value={form.kind} onChange={set('kind')}><option value="EXPENSE">Expense</option><option value="INCOME">Income</option></select></div>
            <div><label className="label" htmlFor="bc">Category</label>
              <select id="bc" className="input" value={form.category || data.categories[form.kind][0]} onChange={set('category')}>{data.categories[form.kind].map((c) => <option key={c}>{c}</option>)}</select></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="bl">Description</label>
              <input id="bl" className="input" required minLength={2} maxLength={120} placeholder="e.g. Hall booking, XYZ Tech sponsorship" value={form.label} onChange={set('label')} /></div>
            <div><label className="label" htmlFor="ba">Amount (₹)</label>
              <input id="ba" type="number" min={1} step={1} required className="input" value={form.amount} onChange={set('amount')} /></div>
            <div className="flex items-end"><button className="btn-primary w-full" disabled={busy}>Add</button></div>
          </form>

          <section className="card">
            <h2 className="mb-3 font-semibold text-slate-900">Lines</h2>
            {data.items.length === 0 ? <p className="text-sm text-slate-500">No lines yet. Add your sponsors and expenses above.</p> : (
              <ul className="divide-y divide-slate-100 text-sm">
                {data.items.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="min-w-0"><span className={`mr-2 rounded-full px-2 py-0.5 text-xs ${i.kind === 'INCOME' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-800'}`}>{i.kind === 'INCOME' ? 'Income' : 'Expense'}</span><span className="font-medium">{i.label}</span> <span className="text-xs text-slate-400">{i.category}</span></span>
                    <span className="flex items-center gap-3"><b>{rs(i.amount)}</b><button className="btn-ghost btn-sm text-red-600" onClick={() => remove(i.id)} aria-label={`Delete ${i.label}`}><Trash2 className="h-4 w-4" /></button></span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </DashboardShell>
  );
}
