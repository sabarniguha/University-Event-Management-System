import { useEffect, useState } from 'react';
import { NotebookPen } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// A private note on what you learned. Only you can see it.
export default function JournalBox({ eventId }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/journal/event/${eventId}`);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setText(data.text || ''); }, [data]);
  if (!data || !data.allowed) return null;
  const save = async () => {
    setBusy(true);
    try { await api.put(`/journal/event/${eventId}`, { text }); toast.success('Saved to your journal.'); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const del = async () => { try { await api.delete(`/journal/event/${eventId}`); setText(''); reload(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <section className="card space-y-2">
      <h2 className="flex items-center gap-2 font-semibold text-slate-900"><NotebookPen className="h-4 w-4 text-brand-600" /> My notes</h2>
      <p className="text-xs text-slate-500">What did you learn? Private to you, and collected in My Journal.</p>
      <textarea aria-label="My notes" rows={4} maxLength={data.max} className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Key ideas, people to follow up with, things to try…" />
      <div className="flex gap-2"><button className="btn-primary btn-sm" disabled={busy || text.trim().length < 3} onClick={save}>Save</button>{data.updatedAt && <button className="btn-ghost btn-sm text-red-600" onClick={del}>Delete</button>}</div>
    </section>
  );
}
