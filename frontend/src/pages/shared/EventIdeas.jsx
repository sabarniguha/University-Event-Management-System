import { useState } from 'react';
import { Sparkles, ThumbsUp, Trash2 } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, ConfirmDialog, EmptyState, ErrorBox, Tabs } from '../../components/common/Ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg, fmtDate } from '../../utils/format.js';

const TONE = { OPEN: 'blue', PLANNED: 'yellow', DONE: 'green', DECLINED: 'gray' };
const LABEL = { OPEN: 'Open for votes', PLANNED: 'Being planned', DONE: 'Became an event', DECLINED: 'Not this time' };
const TABS = [['OPEN', 'Open'], ['PLANNED', 'Planned'], ['DONE', 'Done'], ['DECLINED', 'Declined'], ['ALL', 'All']];

function Respond({ idea, onDone }) {
  const toast = useToast();
  const mine = useFetch('/events/mine');
  const [status, setStatus] = useState(idea.status === 'OPEN' ? 'PLANNED' : idea.status);
  const [note, setNote] = useState(idea.responseNote || '');
  const [eventId, setEventId] = useState(idea.event?.id || '');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api.patch(`/ideas/${idea.id}`, { status, note, eventId: eventId ? Number(eventId) : null });
      toast.success(status === 'OPEN' ? 'Reopened.' : 'Saved. Everyone who voted has been told.');
      onDone();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="mt-3 space-y-2 rounded-lg bg-slate-50 p-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <select className="input" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="PLANNED">I will plan it</option><option value="DONE">It became an event</option><option value="DECLINED">Not this time</option><option value="OPEN">Reopen for votes</option>
        </select>
        <select className="input" aria-label="Link an event" value={eventId} onChange={(e) => setEventId(e.target.value)}>
          <option value="">No event linked</option>
          {(mine.data?.events || []).map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
        </select>
      </div>
      <input className="input" maxLength={300} placeholder="A short note for the students (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving...' : 'Save response'}</button>
    </div>
  );
}

// Students suggest events and vote; organisers and admins see what is wanted most and pick ideas up.
export default function EventIdeas() {
  const { user } = useAuth();
  const toast = useToast();
  const student = user.role === 'STUDENT';
  const { data, error, reload } = useFetch('/ideas');
  const [tab, setTab] = useState('OPEN');
  const [f, setF] = useState({ title: '', description: '', category: '' });
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);
  const [del, setDel] = useState(null);
  const ideas = (data?.ideas || []).filter((i) => tab === 'ALL' || i.status === tab);
  const count = (s) => (data?.ideas || []).filter((i) => s === 'ALL' || i.status === s).length;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await api.post('/ideas', f); toast.success('Idea shared. Others can vote on it now.'); setF({ title: '', description: '', category: '' }); reload(); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const vote = async (i) => {
    try { await api.post(`/ideas/${i.id}/vote`); reload(); } catch (err) { toast.error(errMsg(err)); }
  };
  const remove = async () => {
    try { await api.delete(`/ideas/${del.id}`); toast.success('Idea removed.'); setDel(null); reload(); } catch (err) { toast.error(errMsg(err)); }
  };

  return (
    <DashboardShell title="Event ideas" subtitle={student ? 'Suggest an event you would love to see on campus and vote for the ones you like.' : 'What students want to see. Pick up an idea and everyone who voted is told.'}>
      {student && (
        <form onSubmit={submit} className="card space-y-3 p-5">
          <h2 className="font-semibold text-slate-900">Suggest an event</h2>
          <input className="input" required minLength={4} maxLength={100} placeholder="Idea title, e.g. Inter-department robotics challenge" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} aria-label="Idea title" />
          <textarea className="input min-h-[90px]" required minLength={10} maxLength={1000} placeholder="What would it be like? Who is it for?" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} aria-label="Describe your idea" />
          <input className="input" maxLength={40} placeholder="Category (optional), e.g. Technical, Cultural, Sports" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} aria-label="Category" />
          <button className="btn-primary" disabled={busy}>{busy ? 'Sharing...' : 'Share idea'}</button>
        </form>
      )}
      <Tabs tabs={TABS.map(([value, label]) => ({ value, label, count: count(value) }))} value={tab} onChange={setTab} />
      <ErrorBox message={error} />
      {data && ideas.length === 0 && <EmptyState icon={Sparkles} title="No ideas here yet">{student ? 'Be the first to suggest one.' : 'Nothing in this list.'}</EmptyState>}
      <div className="space-y-3">
        {ideas.map((i) => (
          <div key={i.id} className="card flex gap-3 p-4">
            <div className="flex w-14 shrink-0 flex-col items-center">
              <button className={`btn-sm ${i.voted ? 'btn-primary' : 'btn-outline'}`} disabled={!student || i.status !== 'OPEN'} onClick={() => vote(i)} aria-label={i.voted ? 'Remove my vote' : 'Vote for this idea'} title={student ? (i.voted ? 'Remove my vote' : 'Vote for this idea') : 'Only students vote'}><ThumbsUp className="h-4 w-4" /></button>
              <span className="mt-1 text-sm font-semibold text-slate-900">{i.votes}</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-slate-900">{i.title}</p>
                <Badge tone={TONE[i.status]}>{LABEL[i.status]}</Badge>
              </div>
              <p className="text-xs text-slate-500">{i.author}{i.category ? ` · ${i.category}` : ''} · {fmtDate(i.createdAt)}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{i.description}</p>
              {i.responseNote && <p className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-slate-800">{i.responseNote}</p>}
              {i.event && <a href={`/events/${i.event.id}`} className="mt-2 inline-block text-sm font-medium text-brand-600 hover:underline">See the event: {i.event.title}</a>}
              {!student && (open === i.id ? <Respond idea={i} onDone={() => { setOpen(null); reload(); }} /> : <button className="btn-outline btn-sm mt-3" onClick={() => setOpen(i.id)}>Respond</button>)}
              {(user.role === 'ADMIN' || (i.mine && i.status === 'OPEN')) && <button className="btn-ghost btn-sm ml-2 mt-3 text-red-600" onClick={() => setDel(i)} aria-label="Remove idea"><Trash2 className="h-4 w-4" /></button>}
            </div>
          </div>
        ))}
      </div>
      <ConfirmDialog open={Boolean(del)} onClose={() => setDel(null)} danger title="Remove this idea?" message={del ? `"${del.title}" and its votes will be removed.` : ''} confirmLabel="Remove" onConfirm={remove} />
    </DashboardShell>
  );
}
