import { useState } from 'react';
import { Trophy } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { Badge, EmptyState, Loader } from '../common/Ui.jsx';

// Most active students, optionally for one department. Names are shortened except for admins.
export default function ActiveStudents({ title = 'Most active students' }) {
  const [dept, setDept] = useState('');
  const { data, loading } = useFetch(`/recognition/students${dept ? `?department=${encodeURIComponent(dept)}` : ''}`);
  const list = data?.students || [];
  return (
    <div className="card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Department
          <select className="input !w-auto py-1" value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Filter by department">
            <option value="">All departments</option>
            {(data?.departments || []).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
      </div>
      {loading && !data ? <Loader /> : list.length === 0 ? (
        <EmptyState icon={Trophy} title="No one here yet">{dept ? 'No student from this department has attended an event yet.' : 'Students appear here after they attend events.'}</EmptyState>
      ) : (
        <ol className="divide-y divide-slate-100">
          {list.map((r) => (
            <li key={r.rank} className={`flex flex-wrap items-center gap-3 py-2.5 text-sm ${r.isMe ? 'font-semibold text-brand-700' : ''}`}>
              <span className="w-8 text-center text-slate-500">{r.rank}</span>
              <span className="min-w-0 flex-1">{r.name}{r.isMe && ' (you)'}{r.department && <span className="ml-2 text-xs font-normal text-slate-400">{r.department}</span>}</span>
              <span className="text-xs text-slate-500">{r.attended} attended · {r.feedback} reviews</span>
              <Badge>{r.level}</Badge>
              <span className="w-16 text-right">{r.points} pts</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
