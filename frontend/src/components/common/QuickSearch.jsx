import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, FileText, LifeBuoy, Search, X } from 'lucide-react';
import api from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { NAV } from '../navigation/navConfig.js';

export const OPEN_EVENT = 'quicksearch:open';
export const openQuickSearch = () => window.dispatchEvent(new Event(OPEN_EVENT));

const PUBLIC_PAGES = [
  { to: '/', label: 'Home' }, { to: '/events', label: 'Discover Events' }, { to: '/categories', label: 'Categories' },
  { to: '/about', label: 'About' }, { to: '/contact', label: 'Contact' }, { to: '/help', label: 'Help Center' },
];

// Press Ctrl+K (or Cmd+K, or "/") anywhere to jump to a page or find an event by name.
export default function QuickSearch() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [events, setEvents] = useState([]);
  const [active, setActive] = useState(0);
  const input = useRef(null);

  useEffect(() => {
    const show = () => setOpen(true);
    const key = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
      else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setOpen(true); }
      else if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener(OPEN_EVENT, show);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener(OPEN_EVENT, show); window.removeEventListener('keydown', key); };
  }, []);

  useEffect(() => { if (open) { setQ(''); setEvents([]); setActive(0); setTimeout(() => input.current?.focus(), 30); } }, [open]);

  // Event names, after a short pause in typing.
  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2) { setEvents([]); return undefined; }
    let live = true;
    const t = setTimeout(() => {
      api.get('/events', { params: { q: term, scope: 'all', limit: 5, sort: 'upcoming' } })
        .then((r) => { if (live) setEvents(r.data.events || []); }).catch(() => { if (live) setEvents([]); });
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [q, open]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    const pages = [...(user ? NAV[user.role] || [] : PUBLIC_PAGES), ...(user ? [{ to: '/help', label: 'Help Center' }] : [])];
    const seen = new Set();
    const matched = pages.filter((p) => { if (seen.has(p.to)) return false; seen.add(p.to); return !term || p.label.toLowerCase().includes(term); })
      .slice(0, term ? 6 : 8).map((p) => ({ type: 'page', key: `p${p.to}`, label: p.label, to: p.to, icon: p.to === '/help' ? LifeBuoy : FileText }));
    const evs = events.map((e) => ({ type: 'event', key: `e${e.id}`, label: e.title, sub: `${e.category} · ${new Date(e.startsAt).toLocaleDateString()}`, to: `/events/${e.id}`, icon: CalendarDays }));
    const all = term.length >= 2 ? [{ type: 'all', key: 'all', label: `Search all events for "${q.trim()}"`, to: `/events?q=${encodeURIComponent(q.trim())}`, icon: Search }] : [];
    return [...evs, ...matched, ...all];
  }, [q, events, user]);

  if (!open) return null;
  const go = (r) => { if (r) { setOpen(false); navigate(r.to); } };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(results[active]); }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-slate-900/50 px-4 pt-[12vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div role="dialog" aria-modal="true" aria-label="Quick search" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-lift">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4">
          <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKey} placeholder="Find a page or an event..." aria-label="Search pages and events" className="w-full bg-transparent py-3 text-sm text-slate-900 outline-none" />
          <button onClick={() => setOpen(false)} aria-label="Close search" className="rounded p-1 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </div>
        <ul className="max-h-80 overflow-y-auto p-2" role="listbox">
          {results.length === 0 ? <li className="px-3 py-6 text-center text-sm text-slate-500">Nothing found. Try another word.</li> : results.map((r, i) => (
            <li key={r.key} role="option" aria-selected={i === active}>
              <button type="button" onMouseEnter={() => setActive(i)} onClick={() => go(r)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm ${i === active ? 'bg-brand-50 text-brand-700' : 'text-slate-700'}`}>
                <r.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{r.label}{r.sub && <span className="ml-2 text-xs text-slate-400">{r.sub}</span>}</span>
                <span className="text-[10px] uppercase tracking-wide text-slate-400">{r.type === 'event' ? 'Event' : r.type === 'page' ? 'Page' : ''}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-400">Up and down to move, Enter to open, Esc to close. Shortcut: Ctrl+K or /</p>
      </div>
    </div>
  );
}
