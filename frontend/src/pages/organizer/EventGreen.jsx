import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { errMsg } from '../../utils/format.js';

// Organiser: tick the green habits you followed and log the numbers. The score shows on the event page.
export default function EventGreen() {
  const { id } = useParams();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(`/green/event/${id}`);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setF({ wasteKg: data.wasteKg, recycledKg: data.recycledKg, foodDonatedKg: data.foodDonatedKg, reusableCups: data.reusableCups, practices: data.practices }); }, [data]);
  if (loading || !f) return <><ErrorBox message={error} />{!error && <Loader />}</>;
  const num = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggle = (k) => setF({ ...f, practices: f.practices.includes(k) ? f.practices.filter((x) => x !== k) : [...f.practices, k] });
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.put(`/green/event/${id}`, f); toast.success('Saved.'); reload(); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <DashboardShell title="Green event log" subtitle="Tell people how you kept this event sustainable. Your score appears on the event page and in the campus green totals.">
      <Link to={`/organizer/events/${id}/registrations`} className="text-sm text-brand-700 hover:underline">Back to registrations</Link>
      <form onSubmit={save} className="space-y-4">
        <section className="card space-y-2">
          <h2 className="text-sm font-semibold text-slate-900">What did you do?</h2>
          {data.options.map((o) => (
            <label key={o.key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.practices.includes(o.key)} onChange={() => toggle(o.key)} /> {o.label}</label>
          ))}
        </section>
        <section className="card grid gap-3 sm:grid-cols-4">
          <div><label className="label" htmlFor="g-w">Waste (kg)</label><input id="g-w" type="number" min="0" step="0.1" className="input" value={f.wasteKg} onChange={num('wasteKg')} /></div>
          <div><label className="label" htmlFor="g-r">Recycled (kg)</label><input id="g-r" type="number" min="0" step="0.1" className="input" value={f.recycledKg} onChange={num('recycledKg')} /></div>
          <div><label className="label" htmlFor="g-f">Food given away (kg)</label><input id="g-f" type="number" min="0" step="0.1" className="input" value={f.foodDonatedKg} onChange={num('foodDonatedKg')} /></div>
          <div><label className="label" htmlFor="g-c">Reusable cups used</label><input id="g-c" type="number" min="0" step="1" className="input" value={f.reusableCups} onChange={num('reusableCups')} /></div>
        </section>
        <div className="flex items-center gap-3"><button className="btn-primary" disabled={busy}>Save</button>{data.logged && <span className="text-sm text-slate-600">Current score: <b>{data.score}/100</b> ({data.grade}){data.paperSavedSheets ? ` · about ${data.paperSavedSheets} sheets of paper saved` : ''}</span>}</div>
      </form>
    </DashboardShell>
  );
}
