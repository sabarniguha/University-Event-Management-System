import { useState } from 'react';
import api from '../../services/api.js';
import { errMsg } from '../../utils/format.js';

const IDEAS = [
  'A beginner-friendly 24-hour hackathon for first and second year students, next month',
  'A free one-day workshop on Excel and data analysis for management students',
  'An inter-department cricket tournament, teams of 11, small entry fee',
  'A talk on getting your first internship, online, this Saturday evening',
];

const pad = (n) => String(n).padStart(2, '0');
const localNow = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// Describe an event in plain words; the form below is filled in for you to review. Nothing is saved until you save it.
export default function AiEventGenerator({ onApply }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const run = async () => {
    setError(''); setDone(false); setBusy(true);
    try {
      const { data } = await api.post('/event-ai/generate', { prompt: text, now: localNow() }, { timeout: 60000 });
      onApply(data.event);
      setDone(true);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card space-y-3 border-brand-200 bg-brand-50/40">
      <div>
        <h2 className="font-semibold text-slate-900">Describe it, we fill the form</h2>
        <p className="text-xs text-slate-500">Write a line or two about your event. The AI drafts the title, description, schedule, agenda, FAQs and rules below. Check everything before you publish.</p>
      </div>
      <textarea className="input min-h-[80px]" maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. A coding contest for first-year students next Friday afternoon in the CS lab, teams of 2, small entry fee" aria-label="Describe your event" />
      <div className="flex flex-wrap gap-2">
        {IDEAS.map((i) => <button key={i} type="button" className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 hover:border-brand-400" onClick={() => setText(i)}>{i.length > 48 ? `${i.slice(0, 46)}...` : i}</button>)}
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {done && <p className="text-sm text-emerald-700">Done. The form below is filled in. Scroll down, edit anything you like, then save.</p>}
      <button type="button" className="btn-primary" disabled={busy || text.trim().length < 8} onClick={run}>{busy ? 'Writing your event...' : done ? 'Generate again' : 'Generate event'}</button>
    </section>
  );
}
