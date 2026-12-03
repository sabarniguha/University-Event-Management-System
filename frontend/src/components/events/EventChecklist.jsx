import { useEffect, useState } from 'react';
import { CheckSquare, Pencil, Square } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// "What to bring". Organisers write the list (one item per line); registered students see it and tick items off for themselves.
export default function EventChecklist({ eventId }) {
  const { user } = useAuth();
  const toast = useToast();
  const { data, reload } = useFetch(user ? `/checklist/event/${eventId}` : null);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [local, setLocal] = useState({});
  useEffect(() => { setLocal({}); }, [data]);

  if (!user || !data || !data.visible) return null;
  const { items, canManage } = data;
  if (items.length === 0 && !canManage) return null;
  const isDone = (i) => (i.id in local ? local[i.id] : i.done);
  const doneCount = items.filter(isDone).length;

  const toggle = async (item) => {
    const next = !isDone(item);
    setLocal((l) => ({ ...l, [item.id]: next }));
    try { await api.post(`/checklist/item/${item.id}/tick`, { done: next }); }
    catch (e) { setLocal((l) => ({ ...l, [item.id]: !next })); toast.error(errMsg(e)); }
  };
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.put(`/checklist/event/${eventId}`, { items: text.split('\n').map((l) => l.trim()).filter(Boolean) }); toast.success('Checklist saved'); setEditing(false); reload(); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <section className="card" aria-labelledby="checklist-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="checklist-title" className="flex items-center gap-2 text-lg font-semibold text-slate-900"><CheckSquare className="h-5 w-5 text-emerald-500" /> What to bring</h2>
        {canManage && !editing && <button className="btn-outline btn-sm inline-flex items-center gap-1" onClick={() => { setText(items.map((i) => i.text).join('\n')); setEditing(true); }}><Pencil className="h-3.5 w-3.5" /> {items.length ? 'Edit list' : 'Add a checklist'}</button>}
      </div>

      {editing ? (
        <form onSubmit={save} className="space-y-2">
          <label className="block text-sm font-medium text-slate-700">One item per line (up to 15)
            <textarea className="input mt-1 min-h-[140px]" value={text} onChange={(e) => setText(e.target.value)} placeholder={'College ID card\nLaptop and charger\nWater bottle'} />
          </label>
          <p className="text-xs text-slate-500">Registered students are notified the first time you add a list. They tick items off for themselves; you cannot see their ticks.</p>
          <div className="flex gap-2"><button className="btn-primary" disabled={busy}>Save checklist</button><button type="button" className="btn-outline" onClick={() => setEditing(false)}>Cancel</button></div>
        </form>
      ) : items.length === 0 ? <p className="text-sm text-slate-500">No checklist yet. Add the things students should bring or do before the event.</p> : (
        <>
          {!canManage && <p className="mb-2 text-xs text-slate-500">{doneCount} of {items.length} ready</p>}
          <ul className="space-y-1">
            {items.map((i) => (canManage ? (
              <li key={i.id} className="flex items-center gap-2 text-sm text-slate-700"><Square className="h-4 w-4 text-slate-300" /> {i.text}</li>
            ) : (
              <li key={i.id}>
                <button type="button" onClick={() => toggle(i)} aria-pressed={isDone(i)} className="flex w-full items-center gap-2 rounded-lg px-1 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50">
                  {isDone(i) ? <CheckSquare className="h-5 w-5 text-emerald-500" /> : <Square className="h-5 w-5 text-slate-300" />}
                  <span className={isDone(i) ? 'text-slate-400 line-through' : ''}>{i.text}</span>
                </button>
              </li>
            )))}
          </ul>
        </>
      )}
    </section>
  );
}
