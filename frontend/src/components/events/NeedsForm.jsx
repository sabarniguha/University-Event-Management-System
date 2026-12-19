import { useEffect, useState } from 'react';
import { Utensils } from 'lucide-react';
import api from '../../services/api.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

const FOOD = [['VEG', 'Vegetarian'], ['NON_VEG', 'Non-vegetarian'], ['EGG', 'Eggetarian'], ['VEGAN', 'Vegan'], ['JAIN', 'Jain'], ['NONE', 'No food needed']];
const SHIRTS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

// Shown to a student who holds a seat, only when the organiser asks for food, T-shirt size or accessibility details.
export default function NeedsForm({ eventId }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/needs/event/${eventId}/mine`);
  const [v, setV] = useState({ food: '', allergies: '', shirtSize: '', accessNeeds: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (data && data.mine) setV({ food: data.mine.food || '', allergies: data.mine.allergies || '', shirtSize: data.mine.shirtSize || '', accessNeeds: data.mine.accessNeeds || '' }); }, [data]);
  if (!data || !data.eligible) return null;
  const c = data.config;
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.put(`/needs/event/${eventId}/mine`, v); toast.success('Saved. Thank you!'); reload(); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} className="card space-y-3">
      <div>
        <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Utensils className="h-4 w-4 text-brand-600" /> A few details for the organiser</h2>
        <p className="text-xs text-slate-500">{data.mine ? 'You can change these until the event.' : 'This helps the organiser plan food, T-shirts and access.'} Only the organisers of this event can see your answers.</p>
      </div>
      {c.askFood && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="nd-food">Food preference</label>
            <select id="nd-food" className="input" value={v.food} onChange={set('food')}><option value="">Choose...</option>{FOOD.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div><label className="label" htmlFor="nd-all">Allergies (optional)</label><input id="nd-all" className="input" maxLength={100} value={v.allergies} onChange={set('allergies')} placeholder="e.g. peanuts" /></div>
        </div>
      )}
      {c.askShirt && (
        <div className="max-w-[12rem]"><label className="label" htmlFor="nd-shirt">T-shirt size</label>
          <select id="nd-shirt" className="input" value={v.shirtSize} onChange={set('shirtSize')}><option value="">Choose...</option>{SHIRTS.map((s) => <option key={s}>{s}</option>)}</select></div>
      )}
      {c.askAccess && (
        <div><label className="label" htmlFor="nd-acc">Anything we should arrange for you? (optional)</label>
          <input id="nd-acc" className="input" maxLength={200} value={v.accessNeeds} onChange={set('accessNeeds')} placeholder="e.g. wheelchair access, seat near the front" /></div>
      )}
      <div><button className="btn-primary btn-sm" disabled={busy}>{busy ? 'Saving...' : data.mine ? 'Update' : 'Save'}</button></div>
    </form>
  );
}
