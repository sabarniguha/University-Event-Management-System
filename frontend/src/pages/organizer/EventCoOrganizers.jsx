import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { UserPlus, X } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { EmptyState, ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { errMsg } from '../../utils/format.js';

// The owner of an event adds other organisers who can run it together with them.
export default function EventCoOrganizers() {
  const { id } = useParams();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(`/co-organisers/event/${id}`);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const add = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const { data: r } = await api.post(`/co-organisers/event/${id}`, { email }); toast.success(`${r.added.name} is now a co-organiser.`); setEmail(''); reload(); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const remove = async (userId) => {
    try { await api.delete(`/co-organisers/event/${id}/${userId}`); reload(); } catch (err) { toast.error(errMsg(err)); }
  };

  if (loading) return <Loader />;
  const list = data?.coOrganizers || [];
  return (
    <DashboardShell title={`Co-organisers: ${data?.event?.title || ''}`} subtitle="Co-organisers can manage registrations, attendance, certificates, messages and the rest of this event, but only the owner can delete it or add co-organisers."
      actions={<Link to={`/organizer/events/${id}/registrations`} className="btn-outline">Back to registrations</Link>}>
      <ErrorBox message={error} />
      {data && <p className="text-sm text-slate-600">Owner: <b>{data.owner?.name}</b></p>}
      {data?.canEdit && (
        <form onSubmit={add} className="card flex flex-wrap items-end gap-3">
          <div className="min-w-[16rem] flex-1"><label className="label" htmlFor="coe">Organiser's email</label>
            <input id="coe" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colleague@college.edu" /></div>
          <button className="btn-primary" disabled={busy}><UserPlus className="h-4 w-4" /> Add co-organiser</button>
          <p className="w-full text-xs text-slate-500">They need an organiser account. For students who only scan tickets, use Event staff instead.</p>
        </form>
      )}
      {list.length === 0 ? <EmptyState icon={UserPlus} title="No co-organisers yet">Add organisers by their account email. They get a notification with a link to this event.</EmptyState> : (
        <ul className="card divide-y divide-slate-100 text-sm">
          {list.map((c) => (
            <li key={c.userId} className="flex items-center justify-between gap-3 py-2">
              <span><span className="font-medium">{c.name}</span> <span className="text-xs text-slate-400">{c.email}</span></span>
              {data.canEdit && <button className="btn-ghost btn-sm text-red-600" onClick={() => remove(c.userId)} aria-label={`Remove ${c.name}`}><X className="h-4 w-4" /></button>}
            </li>
          ))}
        </ul>
      )}
    </DashboardShell>
  );
}
