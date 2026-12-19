import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import api, { downloadFile } from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { errMsg } from '../../utils/format.js';

const Bars = ({ block, total }) => (
  <ul className="space-y-1.5 text-sm">
    {block.counts.map((c) => (
      <li key={c.value} className="flex items-center gap-3">
        <span className="w-36 shrink-0 text-slate-700">{c.label}</span>
        <span className="h-2 flex-1 rounded bg-slate-100"><span className="block h-2 rounded bg-brand-500" style={{ width: `${total ? (c.count / total) * 100 : 0}%` }} /></span>
        <b className="w-8 text-right">{c.count}</b>
      </li>
    ))}
    {block.unanswered > 0 && <li className="text-xs text-slate-400">{block.unanswered} have not answered yet</li>}
  </ul>
);

// Organiser: choose which details to ask students for, then see the totals for catering and planning.
export default function EventNeeds() {
  const { id } = useParams();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(`/needs/event/${id}/summary`);
  const [busy, setBusy] = useState(false);
  if (loading || !data) return <Loader />;
  const cfg = data.config;
  const s = data.summary;

  const toggle = async (key) => {
    setBusy(true);
    try { await api.put(`/needs/event/${id}/config`, { ...cfg, [key]: !cfg[key] }); await reload(); toast.success(!cfg[key] ? 'Turned on. Students who already hold a seat were asked.' : 'Turned off.'); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const Switch = ({ k, label, hint }) => (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3">
      <input type="checkbox" className="mt-1" checked={cfg[k]} disabled={busy} onChange={() => toggle(k)} />
      <span><b className="text-sm text-slate-900">{label}</b><span className="block text-xs text-slate-500">{hint}</span></span>
    </label>
  );

  return (
    <DashboardShell title={`Catering and needs: ${data.event.title}`} subtitle="Ask only what you need. Students answer on the event page after they register."
      actions={<Link to={`/organizer/events/${id}/registrations`} className="btn-outline">Back to event</Link>}>
      <ErrorBox message={error} />
      <section className="card space-y-3">
        <h2 className="font-semibold text-slate-900">What to ask</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Switch k="askFood" label="Food preference" hint="Veg, non-veg, vegan, Jain... plus allergies" />
          <Switch k="askShirt" label="T-shirt size" hint="XS to XXL" />
          <Switch k="askAccess" label="Accessibility needs" hint="A short note, such as wheelchair access" />
        </div>
      </section>
      {!s && <p className="text-sm text-slate-500">Turn on a question above to start collecting answers.</p>}
      {s && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-600">Counts are for the <b>{s.seats}</b> students who hold a confirmed seat.</p>
            <button className="btn-outline btn-sm" onClick={() => downloadFile(`/needs/event/${id}/export`, `needs-event-${id}.csv`).catch((e) => toast.error(errMsg(e)))}><Download className="h-4 w-4" /> Download list (CSV)</button>
          </div>
          {s.food && <section className="card space-y-3"><h2 className="font-semibold text-slate-900">Food</h2><Bars block={s.food} total={s.seats} />
            {s.allergies.length > 0 && <div><p className="text-sm font-medium text-slate-800">Allergies</p><ul className="mt-1 list-disc pl-5 text-sm text-slate-600">{s.allergies.map((a, i) => <li key={i}><b>{a.name}</b>: {a.note}</li>)}</ul></div>}</section>}
          {s.shirt && <section className="card space-y-3"><h2 className="font-semibold text-slate-900">T-shirt sizes</h2><Bars block={s.shirt} total={s.seats} /></section>}
          {s.access && <section className="card space-y-2"><h2 className="font-semibold text-slate-900">Accessibility needs</h2>
            {s.access.length === 0 ? <p className="text-sm text-slate-500">Nobody has asked for anything yet.</p> : <ul className="list-disc pl-5 text-sm text-slate-600">{s.access.map((a, i) => <li key={i}><b>{a.name}</b>: {a.note}</li>)}</ul>}</section>}
        </>
      )}
    </DashboardShell>
  );
}
