import { Copy, Share2 } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardShell from '../../components/DashboardShell.jsx';
import { Badge, ErrorBox, Loader, StatCard } from '../../components/common/Ui.jsx';
import { fmtDate } from '../../utils/format.js';

// Invite friends. Both of you earn bonus points when the friend attends their first event.
export default function Referrals() {
  const toast = useToast();
  const me = useFetch('/referrals/me');
  const lb = useFetch('/referrals/leaderboard');
  if (me.loading) return <Loader />;
  const d = me.data;
  const link = d ? `${window.location.origin}/r/${d.code}` : '';
  const text = `Join me on UniEvents, our campus events app: ${link}`;
  const copy = async () => { try { await navigator.clipboard.writeText(link); toast.success('Link copied.'); } catch (e) { toast.error('Could not copy. Select the link and copy it.'); } };

  return (
    <DashboardShell title="Invite friends" subtitle={d ? `When a friend joins with your link and attends their first event, you earn ${d.rules.referrer} bonus points and they earn ${d.rules.friend}.` : ''}>
      <ErrorBox message={me.error} />
      {d && (
        <>
          <section className="card space-y-3">
            <p className="text-sm font-medium text-slate-800">Your invite link</p>
            <div className="flex flex-wrap items-center gap-2">
              <input readOnly className="input min-w-[16rem] flex-1" value={link} aria-label="Your invite link" onFocus={(e) => e.target.select()} />
              <button className="btn-outline btn-sm" onClick={copy}><Copy className="h-4 w-4" /> Copy</button>
              <a className="btn-primary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"><Share2 className="h-4 w-4" /> WhatsApp</a>
            </div>
            <p className="text-xs text-slate-500">The link works for friends who sign up in the next {d.rules.claimDays} days.{d.invitedBy ? ` You joined through ${d.invitedBy.name}'s invite${d.invitedBy.rewarded ? ' and earned your welcome bonus.' : '. Attend an event to earn your welcome bonus.'}` : ''}</p>
          </section>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Friends joined" value={d.stats.joined} />
            <StatCard label="Friends who attended" value={d.stats.rewarded} tone="green" />
            <StatCard label="Referral bonus points" value={d.stats.bonusPoints} hint="Kept separate from your event points" tone="yellow" />
          </div>
          <section className="card space-y-2">
            <h2 className="font-semibold text-slate-900">Your friends</h2>
            {d.friends.length === 0 ? <p className="text-sm text-slate-500">Nobody yet. Share your link above.</p> : (
              <ul className="divide-y divide-slate-100 text-sm">{d.friends.map((f, i) => <li key={i} className="flex items-center justify-between py-2"><span>{f.name} <span className="text-xs text-slate-400">joined {fmtDate(f.joinedAt)}</span></span><Badge tone={f.status === 'REWARDED' ? 'green' : 'yellow'}>{f.status === 'REWARDED' ? `+${d.rules.referrer} points` : 'Waiting for first event'}</Badge></li>)}</ul>
            )}
          </section>
        </>
      )}
      {lb.data && lb.data.leaderboard.length > 0 && (
        <section className="card space-y-2">
          <h2 className="font-semibold text-slate-900">Top referrers</h2>
          <ol className="divide-y divide-slate-100 text-sm">{lb.data.leaderboard.map((r) => <li key={r.rank} className={`flex items-center justify-between py-2 ${r.isMe ? 'font-semibold' : ''}`}><span><b className="mr-2 inline-block w-6 text-slate-400">{r.rank}</b>{r.name}{r.department ? <span className="ml-2 text-xs text-slate-400">{r.department}</span> : null}</span><span>{r.friends} friend{r.friends === 1 ? '' : 's'}</span></li>)}</ol>
        </section>
      )}
    </DashboardShell>
  );
}
