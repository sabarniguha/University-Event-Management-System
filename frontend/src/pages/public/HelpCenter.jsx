import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LifeBuoy, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { startTour } from '../../components/common/WelcomeTour.jsx';

// Plain-language guides for each role. Every answer points at a real page in the app.
const GUIDES = {
  STUDENT: [
    ['How do I register for an event?', 'Open an event from Discover Events and press Register. Paid events ask you to pay first. If the event is full you join the waitlist and are told when a seat opens; you then have a limited time to confirm it on My Registrations.', '/events'],
    ['Where is my ticket and how do I check in?', 'My Tickets shows a QR code for each confirmed registration. Show it at the entrance, or scan the event QR yourself when self check-in is on. Tickets also open offline once saved.', '/student/tickets'],
    ['How do I get a certificate?', 'Certificates appear after you are marked present at an event whose organiser issues them. Each one has a code anyone can verify on the website.', '/student/certificates'],
    ['What are points and badges?', 'You earn points for attending events, giving feedback and joining teams. Badges unlock as you go and the leaderboard can be filtered by department.', '/student/rewards'],
    ['How do I save events and see my schedule?', 'Press Save on any event page. My Calendar shows saved, registered and waitlisted events by day and warns you when two overlap.', '/student/calendar'],
    ['How do I track my progress?', 'My Progress shows your activity by day, week, month or year with charts and simple tips. My Report and Activity Transcript give you a PDF you can keep.', '/student/progress'],
    ['Can I volunteer at events?', 'Organisers can add you to an event\'s staff. Your hours are recorded and shown on Volunteer hours with a printable certificate.', '/student/volunteer'],
  ],
  ORGANIZER: [
    ['How do I create and publish an event?', 'Use Create Event, fill in the details and submit. Admins approve it before it goes public. You can repeat an event weekly or monthly from its Manage Registrations page.', '/organizer/events/new'],
    ['How do I mark attendance?', 'Use the QR Attendance Scanner or Scan Tickets (Camera) at the door. The live check-in page shows who has arrived as it happens.', '/organizer/scan'],
    ['How do I tell registered students about a change?', 'Open the event, use Messages to send an update. Students get a notification, and the update is saved on the event page as "Latest updates".', '/organizer/events'],
    ['How do I run a poll or answer questions?', 'On your event page you can start a live poll for registered students and answer questions from the Questions and answers box.', '/organizer/events'],
    ['How do I add co-organisers or a budget?', 'Each event has Co-organisers and Budget pages under your events. Co-organisers can manage the event with you.', '/organizer/events'],
    ['Where do I see how my events are doing?', 'Progress Analysis shows registrations, attendance, income and ratings over time. Reports (PDF) creates a printable summary with AI insights at the end.', '/organizer/progress'],
    ['After the event', 'Write a recap and add photos on the event page. Issue certificates from Certificates. Students rate the event and you see the ratings in Analytics.', '/organizer/certificates'],
  ],
  ADMIN: [
    ['How do I approve events?', 'Event Approvals lists events waiting for review. Approve, or reject with a reason so the organiser can fix it.', '/admin/approvals'],
    ['How do I manage users and organiser requests?', 'User Management, Student Management and Organizer Management let you search, activate or deactivate accounts and review organiser applications.', '/admin/users'],
    ['Where can I see platform health?', 'Reports & Analytics and Progress Analysis show registrations, attendance and revenue over time with pie charts. Event Ratings ranks events and organisers.', '/admin/analytics'],
    ['How do I spot clashes and quiet periods?', 'Campus Calendar shows every event by day and flags two events at the same venue and time.', '/admin/calendar'],
    ['How do I send a notice to everyone?', 'Announcements lets you publish to all users, only students or only organisers. System Notifications sends a notification to selected users.', '/announcements'],
    ['Where are the audit trail and settings?', 'Audit Logs records important actions. Platform Settings holds site-wide options.', '/admin/audit-logs'],
  ],
  PUBLIC: [
    ['Do I need an account to look around?', 'No. You can browse events, categories and the calendar without signing in. Create an account to register, save events and get tickets.', '/events'],
    ['How do I create an account?', 'Press Create an account and sign up with your college email. Verify the email we send you, then log in.', '/register'],
    ['I forgot my password', 'Use Forgot password on the login page and we email you a reset link.', '/forgot-password'],
    ['How do I verify a certificate or ticket?', 'Use the verification link printed on it, or scan its QR code. No login is needed.', '/events'],
  ],
};
const ALL_LABEL = { STUDENT: 'For students', ORGANIZER: 'For organisers', ADMIN: 'For admins', PUBLIC: 'Getting started' };
const TIPS = [['Ctrl+K or /', 'Search pages and events from anywhere'], ['Language', 'Switch to Hindi or Bengali from the top bar'], ['Dark mode', 'Use the moon icon in the top bar'], ['Install', 'Add the app to your phone from the footer']];

export default function HelpCenter() {
  const { user } = useAuth();
  const own = user?.role || 'PUBLIC';
  const [tab, setTab] = useState(own);
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const tabs = user ? [own, ...['STUDENT', 'ORGANIZER', 'ADMIN', 'PUBLIC'].filter((r) => r !== own && r !== 'ADMIN' && (r !== 'PUBLIC'))] : ['PUBLIC', 'STUDENT', 'ORGANIZER'];
  const pool = term ? Object.values(GUIDES).flat() : GUIDES[tab];
  const items = pool.filter(([a, b]) => !term || `${a} ${b}`.toLowerCase().includes(term));

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight text-slate-900"><LifeBuoy className="h-7 w-7 text-brand-600" /> Help Center</h1>
      <p className="mt-1 text-slate-600">Short answers to common questions. Can't find yours? <Link className="font-medium text-brand-600 hover:underline" to="/contact">Contact us</Link>.</p>

      {user && <button className="btn-outline btn-sm mt-4" onClick={startTour}>Take the welcome tour again</button>}

      <label className="relative mt-5 block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input className="input !pl-9" placeholder="Search the help articles" aria-label="Search the help articles" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>

      {!term && (
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Help topics">
          {tabs.map((r) => (
            <button key={r} role="tab" aria-selected={tab === r} onClick={() => setTab(r)} className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === r ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{ALL_LABEL[r]}</button>
          ))}
        </div>
      )}

      <div className="mt-4 space-y-3">
        {items.length === 0 ? <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">No article matches. Try a shorter word, or contact us.</p> : items.map(([a, b, to]) => (
          <details key={a} className="group rounded-xl border border-slate-200 px-4 py-3">
            <summary className="cursor-pointer font-medium text-slate-900">{a}</summary>
            <p className="mt-2 text-sm text-slate-600">{b}</p>
            {(!user || user.role !== 'PUBLIC') && <Link to={to} className="mt-2 inline-block text-sm font-medium text-brand-600 hover:underline">Take me there</Link>}
          </details>
        ))}
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {TIPS.map(([k, v]) => <div key={k} className="rounded-xl bg-slate-50 px-4 py-3 text-sm"><p className="font-semibold text-slate-900">{k}</p><p className="text-slate-600">{v}</p></div>)}
      </div>
    </div>
  );
}
