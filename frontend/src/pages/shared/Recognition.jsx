import { Lock, Medal, Star, Trophy } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import DashboardShell, { StatCard } from '../../components/DashboardShell.jsx';
import { EmptyState, ErrorBox, Loader } from '../../components/common/Ui.jsx';
import ActiveStudents from '../../components/recognition/ActiveStudents.jsx';

const STAT_LABELS = {
  events: 'Finished events', attendees: 'Attendees welcomed', ratings: 'Ratings received', avgRating: 'Average rating', categories: 'Categories',
  reviewed: 'Events reviewed', announcements: 'Announcements', organizerReviews: 'Organiser applications reviewed',
};

// Badges for organisers and admins, plus the top organisers and the most active students.
export default function Recognition() {
  const me = useFetch('/recognition/me');
  const orgs = useFetch('/recognition/organisers');
  const d = me.data;
  const earned = d ? d.badges.filter((b) => b.earned).length : 0;

  return (
    <DashboardShell title="Badges and leaderboard" subtitle="Badges are earned from real activity on the platform.">
      <ErrorBox message={me.error || orgs.error} />
      {me.loading && !d ? <Loader /> : d && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Badges earned" value={`${earned} / ${d.badges.length}`} icon={Trophy} />
            {Object.entries(d.stats).slice(0, 2).map(([k, v]) => <StatCard key={k} label={STAT_LABELS[k] || k} value={v} icon={k === 'avgRating' ? Star : Medal} />)}
          </div>
          <div className="card">
            <h2 className="mb-3 font-semibold text-slate-900">Your badges</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {d.badges.map((b) => (
                <div key={b.key} className={`flex items-start gap-3 rounded-xl border p-3 ${b.earned ? 'border-amber-300 bg-amber-50' : 'border-slate-200 opacity-70'}`}>
                  <span className={`mt-0.5 rounded-full p-2 ${b.earned ? 'bg-amber-400 text-white' : 'bg-slate-200 text-slate-500'}`}>{b.earned ? <Medal className="h-4 w-4" /> : <Lock className="h-4 w-4" />}</span>
                  <div><p className="font-medium text-slate-900">{b.name}</p><p className="text-xs text-slate-500">{b.description}</p></div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500">{Object.entries(d.stats).map(([k, v]) => `${STAT_LABELS[k] || k}: ${v}`).join(' · ')}</p>
          </div>
        </>
      )}

      <div className="card">
        <h2 className="mb-3 font-semibold text-slate-900">Top organisers</h2>
        {orgs.loading && !orgs.data ? <Loader /> : (orgs.data?.organisers || []).length === 0 ? (
          <EmptyState icon={Trophy} title="No finished events yet">Organisers appear here once their events have ended.</EmptyState>
        ) : (
          <ol className="divide-y divide-slate-100">
            {orgs.data.organisers.map((o) => (
              <li key={o.rank} className={`flex flex-wrap items-center gap-3 py-2.5 text-sm ${o.isMe ? 'font-semibold text-brand-700' : ''}`}>
                <span className="w-8 text-center text-slate-500">{o.rank}</span>
                <span className="min-w-0 flex-1">{o.name}{o.isMe && ' (you)'}</span>
                <span className="text-xs text-slate-500">{o.events} events · {o.attendees} attendees{o.ratings ? ` · ${o.avgRating}★` : ''}</span>
                <span className="text-xs text-slate-500">{o.badges} badges</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <ActiveStudents />
    </DashboardShell>
  );
}
