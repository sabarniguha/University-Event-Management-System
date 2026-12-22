import { Leaf } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';

// Shows an event's green score once the organiser has logged it.
export default function GreenBadge({ eventId }) {
  const { data } = useFetch(`/green/public/${eventId}`);
  if (!data || !data.logged) return null;
  return (
    <section className="card space-y-1">
      <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Leaf className="h-4 w-4 text-green-600" /> Green score: {data.score}/100 <span className="text-sm font-normal text-slate-500">({data.grade})</span></h2>
      <p className="text-xs text-slate-500">
        {data.recycledKg > 0 ? `${data.recycledKg} kg recycled · ` : ''}{data.foodDonatedKg > 0 ? `${data.foodDonatedKg} kg of food given away · ` : ''}{data.reusableCups > 0 ? `${data.reusableCups} reusable cups · ` : ''}{data.paperSavedSheets > 0 ? `about ${data.paperSavedSheets} sheets of paper saved` : ''}
      </p>
    </section>
  );
}
