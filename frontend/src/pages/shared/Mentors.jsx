import { useEffect, useState } from 'react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

// Seniors and alumni offer a short chat; students ask. Contact details appear only after a mentor says yes.
export default function Mentors() {
  const { user } = useAuth();
  const toast = useToast();
  const [topic, setTopic] = useState('');
  const dir = useFetch(`/mentors?topic=${encodeURIComponent(topic)}`);
  const mine = useFetch('/mentors/me');
  const [asking, setAsking] = useState(null);
  const [message, setMessage] = useState('');
  const [p, setP] = useState({ headline: '', topics: '', bio: '', active: true });
  const [editing, setEditing] = useState(false);
  useEffect(() => { if (mine.data?.profile) setP({ ...mine.data.profile, topics: mine.data.profile.topics.join(', ') }); }, [mine.data]);
  if (mine.loading) return <Loader />;
  const run = async (fn, ok) => { try { await fn(); if (ok) toast.success(ok); dir.reload(); mine.reload(); } catch (e) { toast.error(errMsg(e)); } };
  const canMentor = user?.role === 'STUDENT' || user?.role === 'ORGANIZER';
  const tone = { PENDING: 'yellow', ACCEPTED: 'green', DECLINED: 'red' };

  return (
    <DashboardShell title="Mentors" subtitle="Seniors and alumni who offer a short chat about studies, careers or campus life.">
      <ErrorBox message={dir.error || mine.error} />
      <section className="card space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">{mine.data?.profile ? 'Your mentor profile' : 'Become a mentor'}</h2>
          {canMentor && <button className="btn-outline btn-sm" onClick={() => setEditing(!editing)}>{editing ? 'Close' : mine.data?.profile ? 'Edit' : 'Offer to mentor'}</button>}
        </div>
        {editing && (
          <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.put('/mentors/me', p); setEditing(false); }, 'Saved.'); }}>
            <input aria-label="Headline" required minLength={5} maxLength={80} className="input" placeholder="Headline, e.g. Data analyst, batch of 2022" value={p.headline} onChange={(e) => setP({ ...p, headline: e.target.value })} />
            <input aria-label="Topics" required className="input" placeholder="Topics, separated by commas: placements, ml, higher studies" value={p.topics} onChange={(e) => setP({ ...p, topics: e.target.value })} />
            <textarea aria-label="About you" maxLength={400} rows={3} className="input" placeholder="A few lines about how you can help" value={p.bio} onChange={(e) => setP({ ...p, bio: e.target.value })} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.active} onChange={(e) => setP({ ...p, active: e.target.checked })} /> Accepting new requests</label>
            <div><button className="btn-primary">Save</button></div>
          </form>
        )}
        {mine.data?.incoming.length > 0 && (
          <ul className="divide-y divide-slate-100 text-sm">
            {mine.data.incoming.map((r) => (
              <li key={r.id} className="space-y-1 py-2">
                <p><b>{r.name}</b> {r.department && <span className="text-slate-500">({r.department})</span>} <Badge tone={tone[r.status]}>{r.status}</Badge> <span className="text-xs text-slate-400">{fmtDate(r.createdAt)}</span></p>
                <p className="text-slate-700">"{r.message}"</p>
                {r.email && <p className="text-xs text-slate-500">Contact: {r.email}</p>}
                {r.status === 'PENDING' && <div className="flex gap-2"><button className="btn-primary btn-sm" onClick={() => run(() => api.post(`/mentors/requests/${r.id}/respond`, { accept: true }), 'Accepted.')}>Accept</button><button className="btn-outline btn-sm" onClick={() => run(() => api.post(`/mentors/requests/${r.id}/respond`, { accept: false }), 'Declined.')}>Decline</button></div>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {mine.data?.sent.length > 0 && (
        <section className="card space-y-1">
          <h2 className="text-sm font-semibold text-slate-900">Your requests</h2>
          <ul className="divide-y divide-slate-100 text-sm">{mine.data.sent.map((r) => <li key={r.id} className="py-1.5">{r.mentor} <Badge tone={tone[r.status]}>{r.status}</Badge> {r.email && <span className="text-xs text-slate-500">Contact: {r.email}</span>}</li>)}</ul>
        </section>
      )}

      <div className="flex items-end gap-2"><div><label className="label" htmlFor="m-topic">Filter by topic</label><input id="m-topic" className="input" maxLength={24} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. placements" /></div></div>
      {dir.data?.mentors.length === 0 && <p className="text-sm text-slate-500">No mentors found yet.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {dir.data?.mentors.map((m) => (
          <section key={m.userId} className="card space-y-2">
            <div><h3 className="font-semibold text-slate-900">{m.name}</h3><p className="text-sm text-slate-600">{m.headline}</p></div>
            <p className="flex flex-wrap gap-1">{m.topics.map((t) => <Badge key={t}>{t}</Badge>)}</p>
            {m.bio && <p className="text-sm text-slate-600">{m.bio}</p>}
            {user?.role === 'STUDENT' && !m.isMe && (m.myRequest ? <Badge tone={tone[m.myRequest]}>{m.myRequest}</Badge> : asking === m.userId ? (
              <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post(`/mentors/${m.userId}/request`, { message }); setAsking(null); setMessage(''); }, 'Request sent.'); }}>
                <textarea required minLength={10} maxLength={300} rows={3} className="input" aria-label="Your message" placeholder="What would you like help with?" value={message} onChange={(e) => setMessage(e.target.value)} />
                <div className="flex gap-2"><button className="btn-primary btn-sm">Send</button><button type="button" className="btn-ghost btn-sm" onClick={() => setAsking(null)}>Cancel</button></div>
              </form>
            ) : <button className="btn-outline btn-sm" onClick={() => setAsking(m.userId)}>Ask for advice</button>)}
          </section>
        ))}
      </div>
    </DashboardShell>
  );
}
