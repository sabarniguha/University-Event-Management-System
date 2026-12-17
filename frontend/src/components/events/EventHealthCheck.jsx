import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import api from '../../services/api.js';
import { errMsg, toLocalInput } from '../../utils/format.js';

const LOOK = {
  error: { icon: AlertTriangle, cls: 'text-red-600', label: 'Fix this' },
  warn: { icon: AlertTriangle, cls: 'text-amber-600', label: 'Risky' },
  tip: { icon: Info, cls: 'text-sky-600', label: 'Tip' },
};

// Scans the draft in the form and lists what is wrong or missing. Nothing is saved; fixes only change the form.
export default function EventHealthCheck({ form, lists, eventId, onFix }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const iso = (v) => (v ? new Date(v).toISOString() : '');
  const run = async (override) => {
    setError(''); setBusy(true);
    try {
      const f = { ...form, ...(override || {}) };
      const { data } = await api.post('/event-health/check', {
        ...f, ...lists, id: eventId || undefined,
        capacity: Number(f.capacity), fee: Number(f.fee), teamMin: Number(f.teamMin), teamMax: Number(f.teamMax),
        startsAt: iso(f.startsAt), endsAt: iso(f.endsAt), registrationDeadline: iso(f.registrationDeadline), earlyBirdUntil: iso(f.earlyBirdUntil),
        earlyBirdFee: f.earlyBirdFee === '' ? '' : Number(f.earlyBirdFee),
        tzOffsetMin: new Date().getTimezoneOffset(),
      });
      setResult(data);
    } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  };

  const apply = (fix) => {
    const set = Object.fromEntries(Object.entries(fix.set).map(([k, v]) => [k, (fix.dates || []).includes(k) ? toLocalInput(v) : v]));
    onFix(set);
    run(set);
  };

  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-slate-900"><ShieldCheck className="h-4 w-4 text-brand-600" /> Health check</h2>
          <p className="text-xs text-slate-500">Before you publish, scan this event for mistakes and gaps. Nothing is saved.</p>
        </div>
        <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => run()}>{busy ? 'Checking...' : result ? 'Check again' : 'Check my event'}</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {result && (
        <div className="space-y-2">
          <p className={`flex items-center gap-2 text-sm font-medium ${result.ready ? 'text-emerald-700' : 'text-red-700'}`}>
            {result.ready ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            Score {result.score}/100. {result.issues.length === 0 ? 'Everything looks good.' : result.ready ? 'No blocking problems.' : `${result.errors} thing${result.errors === 1 ? '' : 's'} to fix before this works properly.`}
          </p>
          {result.issues.map((i) => {
            const L = LOOK[i.level]; const Icon = L.icon;
            return (
              <div key={i.code} className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-slate-50 p-2 text-sm">
                <p className="flex min-w-0 flex-1 items-start gap-2 text-slate-700"><Icon className={`mt-0.5 h-4 w-4 shrink-0 ${L.cls}`} /><span><b className={L.cls}>{L.label}:</b> {i.message}</span></p>
                {i.fix && <button type="button" className="btn-primary btn-sm" onClick={() => apply(i.fix)}>{i.fix.label}</button>}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
