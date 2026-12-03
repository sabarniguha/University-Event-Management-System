import { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { Link } from 'react-router-dom';

// More common questions for the home page, grouped by topic and searchable. The five original questions stay above this.
const GROUPS = {
  'Registration and tickets': [
    ['How do I register for an event?', 'Open the event and press Register. Some events ask for approval first, and paid events ask you to pay before your seat is confirmed. Your QR ticket appears under My Tickets.'],
    ['Can I cancel my registration?', 'Yes. Open My Registrations and cancel any time before the event starts. If you paid and the organiser allows refunds, the refund is started for you.'],
    ['I missed the registration deadline. What can I do?', 'The Register button closes at the deadline. Ask the organiser through the event page; for events with approval, an organiser can still approve a late request.'],
    ['What is the waitlist and how do I get a seat?', 'When an event is full you can join the waitlist. When someone cancels, the next person is offered the seat and has a limited time to confirm it on My Registrations, so keep notifications on.'],
    ['Can I register for two events at the same time?', 'The app lets you, but My Calendar warns you when two of your events overlap, so you can pick one before the day.'],
    ['What if I lose my phone or have no internet at the event?', 'Save your ticket offline from My Tickets, or log in on another device. The organiser can also look you up by name or email and mark you present by hand.'],
    ['Can I invite my friends?', 'Yes. After you register, use "Going with friends" on the event page to invite up to 10 friends by their college email.'],
  ],
  'Payments and refunds': [
    ['How do I pay for a paid event?', 'Press Register and pay online through the secure payment window. Your seat and ticket are confirmed the moment the payment succeeds.'],
    ['I paid but did not get a ticket. What now?', 'Wait a minute and refresh My Registrations. If the event filled up while you were paying, the payment is refunded automatically and reaches your account in a few working days. Still stuck? Contact us with the payment time and event name.'],
    ['How long does a refund take?', 'The refund is started straight away, and your bank usually takes a few working days to show it.'],
    ['Are there discounts?', 'Organisers can create discount codes for an event. Enter the code before paying.'],
  ],
  'Certificates, points and attendance': [
    ['When will I get my certificate?', 'After the event, once the organiser issues certificates to everyone marked present. It then appears under My Certificates, and anyone can verify it with its code or link.'],
    ['I attended but was not marked present. What do I do?', 'Tell the organiser soon after the event with your name and ticket. They can fix attendance, and you can then receive your certificate.'],
    ['How do points, badges and quests work?', 'You earn points for attending events, giving feedback and joining teams. Badges unlock as you go, and Weekly Quests give you five small goals each week to build a streak.'],
    ['Can I download proof of everything I did?', 'Yes. Your Activity Transcript lists the events you attended and your volunteer hours, and you can save or print it as a PDF.'],
    ['Can I volunteer at events?', 'Organisers can add students as event staff. Your hours are recorded and you get a volunteer certificate.'],
  ],
  'For organisers': [
    ['How do I become an organiser?', 'Request organiser access from your student dashboard. An admin reviews it, and you get a notification when it is approved.'],
    ['How long does event approval take?', 'New events wait for an admin to approve them before they go public. You are notified as soon as it is approved, or told what to fix if it is not.'],
    ['How do I check people in?', 'Scan tickets with your phone camera, use the QR attendance scanner, or mark people by hand. The live check-in page shows who has arrived.'],
    ['Can I run an event with a team?', 'Yes. Add co-organisers who can manage the event with you, add staff who can scan tickets, and track your budget on the event.'],
    ['Can I repeat an event every week?', 'Yes. Use Repeat on the event to create a weekly or monthly series. You review the dates before they are created.'],
  ],
  'Account and privacy': [
    ['I forgot my password.', 'Use Forgot password on the login page and we email you a reset link. After 5 wrong tries an account is locked for 15 minutes for safety.'],
    ['I did not get the verification email.', 'Check your spam folder, then request the email again from the login page. Make sure the address was typed correctly.'],
    ['Is my data safe?', 'Passwords are stored securely, accounts can use two-step verification, and only people who need to see your details (such as the organiser of an event you joined) can see them.'],
    ['Can I use the app in Hindi or Bengali?', 'Yes. Use the language switcher at the top of the page. There is also a dark mode and you can install the app on your phone.'],
    ['How do I get event reminders?', 'Reminders arrive 24 hours and 1 hour before events you registered for, as notifications. Turn on browser notifications in Settings to get them as pop-ups, and optionally a Monday weekly digest.'],
  ],
};

export default function MoreFaqs() {
  const topics = Object.keys(GROUPS);
  const [topic, setTopic] = useState(topics[0]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const term = q.trim().toLowerCase();
  const items = useMemo(() => (term
    ? Object.values(GROUPS).flat().filter(([a, b]) => `${a} ${b}`.toLowerCase().includes(term))
    : GROUPS[topic]), [term, topic]);

  return (
    <div className="mx-auto mt-10 max-w-3xl">
      <h3 className="mb-1 text-center text-xl font-bold text-slate-900">More questions, answered</h3>
      <p className="mb-4 text-center text-sm text-slate-500">Pick a topic or search. Still stuck? <Link to="/help" className="font-medium text-brand-600 hover:underline">Open the Help Center</Link> or <Link to="/contact" className="font-medium text-brand-600 hover:underline">contact us</Link>.</p>

      <label className="relative mb-3 block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input className="input !pl-9" placeholder="Search all questions" aria-label="Search all questions" value={q} onChange={(e) => { setQ(e.target.value); setOpen(null); }} />
      </label>

      {!term && (
        <div className="mb-3 flex flex-wrap justify-center gap-2" role="tablist" aria-label="Question topics">
          {topics.map((t) => (
            <button key={t} role="tab" aria-selected={topic === t} onClick={() => { setTopic(t); setOpen(null); }} className={`rounded-full px-4 py-1.5 text-sm font-medium ${topic === t ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}>{t}</button>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {items.length === 0 ? <p className="rounded-xl bg-white px-4 py-6 text-center text-sm text-slate-500">No question matches. Try a shorter word, or ask our assistant at the bottom right.</p> : items.map(([question, answer]) => (
          <div key={question} className="card !p-0">
            <button className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left font-medium text-slate-900" aria-expanded={open === question} onClick={() => setOpen(open === question ? null : question)}>
              {question}
              <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition ${open === question ? 'rotate-180' : ''}`} />
            </button>
            {open === question && <p className="px-5 pb-4 text-sm text-slate-600">{answer}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
