import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';

// Conversation starters and a "find someone who" card for people who have a seat. Ticks are kept on this device only.
export default function IcebreakerCard({ eventId }) {
  const { data } = useFetch(`/icebreakers/event/${eventId}`);
  const key = `uem_ice_${eventId}`;
  const [done, setDone] = useState(() => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { return []; } });
  if (!data || !data.allowed) return null;
  const toggle = (t) => {
    const next = done.includes(t) ? done.filter((x) => x !== t) : [...done, t];
    setDone(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch (e) { /* ignore */ }
  };
  return (
    <section className="card space-y-3">
      <div>
        <h2 className="flex items-center gap-2 font-semibold text-slate-900"><MessageCircle className="h-4 w-4 text-brand-600" /> Break the ice</h2>
        <p className="text-xs text-slate-500">New to a room full of strangers? Try these. {done.length}/{data.tasks.length} found.</p>
      </div>
      <ul className="space-y-1 text-sm text-slate-700">{data.starters.map((s) => <li key={s}>• {s}</li>)}</ul>
      <div className="grid gap-2 sm:grid-cols-2">
        {data.tasks.map((t) => (
          <label key={t} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-sm ${done.includes(t) ? 'border-green-300 bg-green-50 text-slate-500 line-through' : 'border-slate-200'}`}>
            <input type="checkbox" className="mt-0.5" checked={done.includes(t)} onChange={() => toggle(t)} /> {t}
          </label>
        ))}
      </div>
    </section>
  );
}
