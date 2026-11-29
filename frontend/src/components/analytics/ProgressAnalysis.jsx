import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Flame, Minus } from 'lucide-react';
import api from '../../services/api.js';
import { ErrorBox, Loader } from '../common/Ui.jsx';
import { BarsChart, DonutChart, TrendChart } from '../charts/Charts.jsx';
import { errMsg } from '../../utils/format.js';

const GRANS = [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly']];
const fmt = (m, v) => {
  if (v === null || v === undefined) return '-';
  if (m.unit === 'rupees') return `₹${Math.round(v).toLocaleString('en-IN')}`;
  if (m.unit === 'hours') return `${v} h`;
  if (m.unit === 'rating') return `${v} / 5`;
  return Number(v).toLocaleString('en-IN');
};

function Change({ m, unit }) {
  if (m.previous === null || m.previous === undefined) return <span className="text-xs text-slate-400">no earlier {unit} to compare</span>;
  if (m.change === null) return <span className="text-xs text-slate-400">{m.previous === 0 && m.current > 0 ? `new this ${unit}` : `same as last ${unit}`}</span>;
  const up = m.change > 0; const flat = m.change === 0;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return <span className={`flex items-center gap-0.5 text-xs font-semibold ${flat ? 'text-slate-500' : up ? 'text-green-600' : 'text-red-600'}`}><Icon className="h-3.5 w-3.5" /> {Math.abs(m.change)}% vs last {unit}</span>;
}

// Daily / weekly / monthly / yearly progress for the signed-in person. The server decides what is shown for their role.
export default function ProgressAnalysis({ who }) {
  const [gran, setGran] = useState('weekly');
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState('');

  useEffect(() => {
    let live = true; setError('');
    api.get('/progress', { params: { granularity: gran } })
      .then((r) => { if (live) { setD(r.data); setActive((a) => (r.data.metrics.some((m) => m.key === a) ? a : r.data.metrics[0].key)); } })
      .catch((e) => live && setError(errMsg(e)));
    return () => { live = false; };
  }, [gran]);

  const m = d && d.metrics.find((x) => x.key === active);
  const data = d && m ? d.labels.map((label, i) => ({ label, count: m.series[i] })) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Period">
          {GRANS.map(([k, l]) => <button key={k} role="tab" aria-selected={gran === k} onClick={() => setGran(k)} className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${gran === k ? 'bg-white text-brand-700 shadow' : 'text-slate-600 hover:text-slate-900'}`}>{l}</button>)}
        </div>
        {d && <p className="text-xs text-slate-500">{d.span}. The last bar is this {d.unit} so far.</p>}
      </div>
      <ErrorBox message={error} />
      {!d && !error && <Loader />}
      {d && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {d.metrics.map((x) => (
              <button key={x.key} type="button" onClick={() => setActive(x.key)} aria-pressed={active === x.key}
                className={`card text-left transition hover:-translate-y-0.5 ${active === x.key ? 'ring-2 ring-brand-500' : ''}`}>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{x.label}</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">{fmt(x, x.current)}</p>
                <p className="text-xs text-slate-400">this {d.unit} so far{x.total !== null ? ` · ${fmt(x, x.total)} in total` : ''}</p>
                <div className="mt-1"><Change m={x} unit={d.unit} /></div>
              </button>
            ))}
          </div>

          {d.streak && (
            <p className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><Flame className="h-4 w-4" />
              {d.streak.periods > 0 ? <>You have attended an event in <b>{d.streak.periods}</b> {d.streak.unit}{d.streak.periods === 1 ? '' : 's'} in a row. Keep it going!</> : <>No streak yet. Attend an event this {d.streak.unit} to start one.</>}
            </p>
          )}

          {m && (m.unit === 'rating'
            ? <TrendChart title={`${m.label} per ${d.unit}`} subtitle={d.span} data={data} name={m.label} />
            : <BarsChart title={`${m.label} per ${d.unit}`} subtitle={`${d.span}. Pick another card above to change the chart.`} data={data} name={m.label} />)}

          {Array.isArray(d.pies) && d.pies.some((p) => p.data.length > 0) && (
            <div className="grid gap-4 md:grid-cols-2">
              {d.pies.filter((p) => p.data.length > 0).map((p) => (
                <DonutChart key={p.key} title={p.title} subtitle={d.span} data={p.data} />
              ))}
            </div>
          )}

          <section className="card">
            <h2 className="mb-2 font-semibold text-slate-900">What the numbers say{who ? ` about ${who}` : ''}</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">{d.insights.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </section>
        </>
      )}
    </div>
  );
}
