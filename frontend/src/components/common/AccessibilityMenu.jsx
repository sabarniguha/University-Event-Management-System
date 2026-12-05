import { useEffect, useRef, useState } from 'react';
import { Accessibility, RotateCcw } from 'lucide-react';

const KEY = 'a11y:v1';
const DEFAULTS = { text: 'normal', contrast: false, links: false, readable: false, motion: false };
const read = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode: still applies for this visit */ } };

export function applyAccessibility(s) {
  const c = document.documentElement.classList;
  c.toggle('a11y-text-large', s.text === 'large');
  c.toggle('a11y-text-xlarge', s.text === 'xlarge');
  c.toggle('a11y-contrast', Boolean(s.contrast));
  c.toggle('a11y-links', Boolean(s.links));
  c.toggle('a11y-readable', Boolean(s.readable));
  c.toggle('a11y-motion', Boolean(s.motion));
}

// Applies saved choices as soon as the app loads (mounted once in App).
export function AccessibilityApplier() {
  useEffect(() => { applyAccessibility(read()); }, []);
  return null;
}

const TEXT = [['normal', 'A'], ['large', 'A+'], ['xlarge', 'A++']];
const TOGGLES = [['contrast', 'Higher contrast'], ['links', 'Underline links'], ['readable', 'Easy-to-read font and spacing'], ['motion', 'Reduce animations']];

// A small panel in the top bar: bigger text, higher contrast, underlined links, an easier font, and less motion. Saved on this device.
export default function AccessibilityMenu() {
  const [open, setOpen] = useState(false);
  const [s, setS] = useState(read);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const set = (patch) => { const next = { ...s, ...patch }; setS(next); write(next); applyAccessibility(next); };
  const reset = () => { setS({ ...DEFAULTS }); write(DEFAULTS); applyAccessibility(DEFAULTS); };

  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="dialog" aria-label="Accessibility options" title="Accessibility options" className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800">
        <Accessibility className="h-5 w-5" />
      </button>
      {open && (
        <div role="dialog" aria-label="Accessibility options" className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-lift">
          <p className="font-semibold text-slate-900">Make it easier to read</p>
          <p className="mt-3 text-xs text-slate-500">Text size</p>
          <div className="mt-1 flex gap-2" role="group" aria-label="Text size">
            {TEXT.map(([v, label]) => (
              <button key={v} onClick={() => set({ text: v })} aria-pressed={s.text === v} className={`flex-1 rounded-lg border px-2 py-1.5 font-medium ${s.text === v ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>{label}</button>
            ))}
          </div>
          <ul className="mt-3 space-y-2">
            {TOGGLES.map(([k, label]) => (
              <li key={k}>
                <label className="flex cursor-pointer items-center justify-between gap-3 text-slate-700">
                  {label}
                  <input type="checkbox" checked={Boolean(s[k])} onChange={(e) => set({ [k]: e.target.checked })} className="h-4 w-4 accent-brand-600" />
                </label>
              </li>
            ))}
          </ul>
          <button onClick={reset} className="mt-4 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><RotateCcw className="h-3 w-3" /> Reset to default</button>
          <p className="mt-2 text-[11px] text-slate-400">Saved on this device. Dark mode is the moon icon.</p>
        </div>
      )}
    </div>
  );
}
