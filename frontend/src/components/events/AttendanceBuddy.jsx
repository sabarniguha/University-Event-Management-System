import { useState } from 'react';
import { Users } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { Badge } from '../common/Ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

// "Go with someone": students holding a seat opt in and are paired with another student going to the same event.
export default function AttendanceBuddy({ eventId }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/buddies/event/${eventId}`);
  const [intro, setIntro] = useState('');
  const [busy, setBusy] = useState(false);
  if (!data || !data.allowed) return null;

  const run = async (fn, ok) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const mine = data.mine;
  const p = mine?.partner;

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Users className="h-4 w-4 text-brand-600" /> Go with a buddy</h2>
        <p className="text-xs text-slate-500">Do not want to walk in alone? We pair you with another student who is going too, preferring your department and year. Your contact details are shared only with the person you are paired with.</p>
      </div>

      {!mine && (
        <div className="space-y-2">
          <input className="input" maxLength={160} value={intro} onChange={(e) => setIntro(e.target.value)} placeholder="Say a little about yourself (optional), e.g. first year, into coding" aria-label="About you" />
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-primary btn-sm" disabled={busy} onClick={() => run(async () => { await api.post(`/buddies/event/${eventId}`, { intro }); setIntro(''); }, 'Done.')}>Find me a buddy</button>
            {data.looking > 0 && <span className="text-xs text-slate-500">{data.looking} student{data.looking === 1 ? ' is' : 's are'} looking right now</span>}
          </div>
        </div>
      )}

      {mine && mine.status === 'LOOKING' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3">
          <p className="text-sm text-slate-700">You are on the list <Badge tone="yellow">Waiting</Badge> We will tell you the moment another student joins.</p>
          <button className="btn-ghost btn-sm" disabled={busy} onClick={() => run(() => api.delete(`/buddies/event/${eventId}`), 'Removed.')}>Leave the list</button>
        </div>
      )}

      {mine && mine.status === 'MATCHED' && p && (
        <div className="space-y-2 rounded-lg bg-emerald-50 p-3">
          <p className="text-sm font-medium text-emerald-900">Your buddy is {p.name} <Badge tone="green">Paired</Badge></p>
          <p className="text-xs text-emerald-800">{[p.department, p.year ? `Year ${p.year}` : null].filter(Boolean).join(', ') || 'Going to this event too'}</p>
          {p.intro && <p className="text-sm text-emerald-900">"{p.intro}"</p>}
          <p className="text-xs text-emerald-800">Say hi: {p.phone ? `${p.phone} - ` : ''}{p.email}</p>
          <button className="btn-ghost btn-sm text-red-600" disabled={busy} onClick={() => run(() => api.delete(`/buddies/event/${eventId}`), 'You left. Your buddy will be matched with someone else.')}>Cannot go with them</button>
        </div>
      )}
    </section>
  );
}
