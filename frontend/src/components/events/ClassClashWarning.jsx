import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';

// On an event page: tells a student if the event overlaps one of their weekly classes. Advisory only.
export default function ClassClashWarning({ eventId }) {
  const { data } = useFetch(`/timetable/clash/${eventId}`);
  if (!data || data.clashes.length === 0) return null;
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" role="alert">
      <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4" /> This event overlaps your classes</p>
      <ul className="mt-1 list-disc pl-6 text-xs">{data.clashes.map((c) => <li key={c.id}><b>{c.title}</b>, {c.day} {c.start} to {c.end}</li>)}</ul>
      <p className="mt-1 text-xs">You can still register. <Link to="/student/timetable" className="underline">Edit my timetable</Link></p>
    </div>
  );
}
