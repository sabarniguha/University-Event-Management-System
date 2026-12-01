import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Compass, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export const TOUR_EVENT = 'tour:start';
export const startTour = () => window.dispatchEvent(new Event(TOUR_EVENT));

const STEPS = {
  STUDENT: [
    ['Welcome to UniEvents', 'A quick look at what you can do. It takes under a minute, and you can replay it any time from the Help Center.', null],
    ['Find events', 'Discover Events lists everything on campus. Filter by category, date, price or mode, or press Ctrl+K to search by name.', '/events'],
    ['Register and get your ticket', 'Press Register on an event. Your QR ticket appears under My Tickets and works offline once saved.', '/student/tickets'],
    ['Plan your time', 'Press Save on events you like. My Calendar shows saved and registered events and warns you about overlaps.', '/student/calendar'],
    ['Earn points and certificates', 'Attend events, give feedback and join teams to earn points and badges. Certificates appear after you attend.', '/student/rewards'],
    ['You are all set', 'Turn on notifications in Settings so you never miss an update or a waitlist seat. Need help? Open the Help Center.', '/help'],
  ],
  ORGANIZER: [
    ['Welcome, organiser', 'Here is how to run an event from start to finish. Replay this any time from the Help Center.', null],
    ['Create an event', 'Fill in the details, set capacity and fees, and submit. An admin approves it before it goes public.', '/organizer/events/new'],
    ['Manage people', 'Manage Registrations shows who signed up. Send updates, add co-organisers and track your budget from each event.', '/organizer/registrations'],
    ['Check people in', 'Scan tickets with your phone camera. The live check-in page shows arrivals as they happen.', '/organizer/scan'],
    ['Learn from results', 'Progress Analysis and Reports show registrations, attendance and ratings. Add a recap and photos after the event.', '/organizer/progress'],
  ],
  ADMIN: [
    ['Welcome, admin', 'A short tour of the places you will use most. Replay this any time from the Help Center.', null],
    ['Approve events', 'Event Approvals lists events waiting for review. Approve or reject with a reason.', '/admin/approvals'],
    ['Manage users', 'Search, activate or deactivate accounts and review organiser applications.', '/admin/users'],
    ['Watch the platform', 'Reports, Progress Analysis and the Campus Calendar show activity, trends and venue clashes.', '/admin/analytics'],
  ],
};
const seenKey = (u) => `tour:done:${u.id}`;
const read = (k) => { try { return localStorage.getItem(k); } catch { return '1'; } };
const write = (k) => { try { localStorage.setItem(k, '1'); } catch { /* ignore */ } };

// Shown once after someone's first login on a dashboard page. Skippable, and replayable from the Help Center.
export default function WelcomeTour() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [step, setStep] = useState(null);
  const steps = user ? STEPS[user.role] : null;

  useEffect(() => {
    if (!user || !steps || step !== null) return undefined;
    const onDash = /^\/(student|organizer|admin)(\/|$)/.test(pathname);
    if (!onDash || read(seenKey(user))) return undefined;
    const t = setTimeout(() => setStep(0), 800);
    return () => clearTimeout(t);
  }, [user, steps, pathname, step]);

  useEffect(() => {
    const start = () => setStep(0);
    window.addEventListener(TOUR_EVENT, start);
    return () => window.removeEventListener(TOUR_EVENT, start);
  }, []);

  if (!user || !steps || step === null) return null;
  const done = () => { write(seenKey(user)); setStep(null); };
  const [title, text, to] = steps[Math.min(step, steps.length - 1)];
  const last = step >= steps.length - 1;

  return (
    <div className="fixed inset-0 z-[65] flex items-end justify-center bg-slate-900/40 p-4 sm:items-center" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="tour-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lift">
        <div className="flex items-start justify-between gap-3">
          <span className="rounded-full bg-brand-50 p-2 text-brand-600"><Compass className="h-5 w-5" aria-hidden="true" /></span>
          <button onClick={done} aria-label="Skip the tour" className="rounded p-1 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </div>
        <h2 id="tour-title" className="mt-3 text-xl font-bold text-slate-900">{title}</h2>
        <p className="mt-2 text-sm text-slate-600">{text}</p>
        <div className="mt-4 flex gap-1" aria-hidden="true">{steps.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-brand-600' : 'bg-slate-200'}`} />)}</div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <button className="text-sm text-slate-500 hover:underline" onClick={done}>Skip tour</button>
          <div className="flex gap-2">
            {step > 0 && <button className="btn-outline btn-sm" onClick={() => setStep(step - 1)}>Back</button>}
            {to && <button className="btn-outline btn-sm" onClick={() => { done(); navigate(to); }}>Take me there</button>}
            <button className="btn-primary btn-sm" onClick={() => (last ? done() : setStep(step + 1))}>{last ? 'Finish' : 'Next'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
