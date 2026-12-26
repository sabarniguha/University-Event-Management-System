import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { errMsg } from '../../utils/format.js';

// Organiser: allow guests, set limits, and check guests in at the door by their code.
export default function EventGuests() {
  const { id } = useParams();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(`/guests/event/${id}/manage`);
  const [cfg, setCfg] = useState(null);
  const [code, setCode] = useState('');
  useEffect(() => { if (data) setCfg({ ...data.config, totalLimit: data.config.totalLimit ?? '' }); }, [data]);
  if (loading || !cfg) return <><ErrorBox message={error} />{!error && <Loader />}</>;
  const run = async (fn, ok) => { try { const r = await fn(); toast.success(typeof ok === 'function' ? ok(r) : ok); reload(); } catch (e) { toast.error(errMsg(e)); } };

  return (
    <DashboardShell title="Guest passes" subtitle="Let registered students bring a guest. Guests do not use seats, so set a limit that your venue can hold.">
      <Link to={`/organizer/events/${id}/registrations`} className="text-sm text-brand-700 hover:underline">Back to registrations</Link>
      <form className="card grid items-end gap-3 sm:grid-cols-[auto_8rem_10rem_auto]" onSubmit={(e) => { e.preventDefault(); run(() => api.put(`/guests/event/${id}/config`, cfg), 'Saved.'); }}>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} /> Allow guests</label>
        <div><label className="label" htmlFor="gp-per">Per student</label><select id="gp-per" className="input" value={cfg.perStudent} onChange={(e) => setCfg({ ...cfg, perStudent: Number(e.target.value) })}>{[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
        <div><label className="label" htmlFor="gp-total">Total limit</label><input id="gp-total" type="number" min="1" className="input" placeholder="No limit" value={cfg.totalLimit} onChange={(e) => setCfg({ ...cfg, totalLimit: e.target.value })} /></div>
        <button className="btn-primary">Save</button>
      </form>
      <form className="card flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => (await api.post(`/guests/event/${id}/checkin`, { code })).data, (r) => `${r.guestName} checked in (guest of ${r.host}).`); setCode(''); }}>
        <div><label className="label" htmlFor="gp-code">Check in a guest</label><input id="gp-code" required className="input font-mono uppercase" placeholder="G-XXXXXXXX" value={code} onChange={(e) => setCode(e.target.value)} /></div>
        <button className="btn-primary">Check in</button>
        <span className="text-sm text-slate-500">{data.checkedIn} of {data.total} guests checked in</span>
      </form>
      {data.passes.length > 0 && (
        <section className="card">
          <ul className="divide-y divide-slate-100 text-sm">
            {data.passes.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><b>{p.guestName}</b> <span className="text-slate-500">guest of {p.host}{p.guestContact ? ` · ${p.guestContact}` : ''}</span> <span className="font-mono text-xs text-slate-400">{p.code}</span></span>
                {p.status === 'CHECKED_IN' ? <Badge tone="green">Checked in</Badge> : <button className="btn-outline btn-sm" onClick={() => run(() => api.post(`/guests/event/${id}/checkin`, { code: p.code }), 'Checked in.')}>Check in</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </DashboardShell>
  );
}
