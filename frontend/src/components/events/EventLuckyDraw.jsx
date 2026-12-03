import { useEffect, useRef, useState } from 'react';
import { Gift, PartyPopper, Trash2 } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// Lucky draw: organisers pick a prize and draw a winner at random from students marked present. Everyone can see the winners.
export default function EventLuckyDraw({ eventId }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/draws/event/${eventId}`);
  const [prize, setPrize] = useState('');
  const [busy, setBusy] = useState(false);
  const [spin, setSpin] = useState(null); // { name, final, prize }
  const timer = useRef(null);
  useEffect(() => () => clearInterval(timer.current), []);

  if (!data) return null;
  const { canManage, eligible, draws } = data;
  if (draws.length === 0 && !canManage) return null;

  const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const run = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data: r } = await api.post(`/draws/event/${eventId}`, { prize });
      const reel = r.reel.length ? r.reel : [r.draw.winnerShort];
      let i = 0;
      const finish = () => { clearInterval(timer.current); setSpin({ name: r.draw.winner, final: true, prize: r.draw.prize }); setPrize(''); setBusy(false); reload(); };
      if (reduced) return finish();
      setSpin({ name: reel[0], final: false, prize: r.draw.prize });
      timer.current = setInterval(() => {
        i += 1;
        if (i >= 28) return finish();
        setSpin({ name: reel[i % reel.length], final: false, prize: r.draw.prize });
      }, 90);
    } catch (err) { toast.error(errMsg(err)); setBusy(false); }
  };
  const cancel = async (id) => {
    if (!window.confirm('Cancel this draw so the prize can be drawn again?')) return;
    try { await api.delete(`/draws/${id}`); reload(); } catch (err) { toast.error(errMsg(err)); }
  };

  return (
    <section className="card" aria-labelledby="draw-title">
      <h2 id="draw-title" className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-900"><Gift className="h-5 w-5 text-pink-500" /> Lucky draw</h2>

      {canManage && (
        <form onSubmit={run} className="mb-4 flex flex-wrap items-end gap-2">
          <label className="min-w-[200px] flex-1 text-sm font-medium text-slate-700">Prize
            <input className="input mt-1" value={prize} onChange={(e) => setPrize(e.target.value)} placeholder="For example: Wireless earbuds" maxLength={80} required minLength={2} />
          </label>
          <button className="btn-primary" disabled={busy || eligible === 0}>{busy ? 'Drawing...' : 'Draw a winner'}</button>
          <p className="w-full text-xs text-slate-500">{eligible} student{eligible === 1 ? ' is' : 's are'} eligible. Only students marked present can win, and each can win once per event.</p>
        </form>
      )}

      {spin && (
        <div className={`mb-4 rounded-2xl p-6 text-center text-white ${spin.final ? 'bg-gradient-to-br from-pink-500 to-amber-500' : 'bg-slate-800'}`} role="status" aria-live="polite">
          <p className="text-xs uppercase tracking-widest opacity-80">{spin.final ? 'The winner is' : 'Drawing...'}</p>
          <p className={`mt-1 text-3xl font-extrabold ${spin.final ? '' : 'blur-[1px]'}`}>{spin.name}</p>
          <p className="mt-1 text-sm opacity-90">{spin.prize}</p>
          {spin.final && <button className="mt-3 text-xs underline opacity-80" onClick={() => setSpin(null)}>Close</button>}
        </div>
      )}

      {draws.length === 0 ? <p className="text-sm text-slate-500">No draws yet. Mark students present, then draw a winner here.</p> : (
        <ul className="divide-y divide-slate-100">
          {draws.map((d) => (
            <li key={d.id} className={`flex items-center justify-between gap-3 py-2 text-sm ${d.isMe ? 'font-semibold text-pink-600' : 'text-slate-700'}`}>
              <span className="flex items-center gap-2">{d.isMe ? <PartyPopper className="h-4 w-4" /> : <Gift className="h-4 w-4 text-slate-400" />} {d.prize}</span>
              <span className="flex items-center gap-2 text-right">
                {d.detail ? <span>{d.detail.name}<span className="block text-xs font-normal text-slate-500">{[d.detail.email, d.detail.department, d.detail.studentId].filter(Boolean).join(' · ')}</span></span> : d.winner}{d.isMe && ' (that is you!)'}
                {d.canSee && <button onClick={() => cancel(d.id)} className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label={`Cancel draw for ${d.prize}`}><Trash2 className="h-3.5 w-3.5" /></button>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
