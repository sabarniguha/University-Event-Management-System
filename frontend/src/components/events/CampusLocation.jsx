import { useMemo, useState } from 'react';
import { Bike, Bus, Car, Copy, Footprints, LocateFixed, MapPin, Navigation, Phone, Share2 } from 'lucide-react';
import { useToast } from '../../context/ToastContext.jsx';
import { useLanguage } from '../../i18n/LanguageContext.jsx';

// Address and phone numbers are from the university's own contact page (uem.edu.in/uem-kolkata/contact-us).
const PLACES = [
  { key: 'campus', label: 'University campus', name: 'University of Engineering & Management (UEM), Kolkata', address: 'University Area, Plot No. III-B/5, New Town Action Area III, Kolkata 700160', lat: 22.560373, lng: 88.487701, phone: '+91 80100 70050', note: 'Main campus: classes, fests and most events.' },
  { key: 'gurukul', label: 'Salt Lake: IEM Gurukul', name: 'IEM Gurukul Campus', address: 'Y-12, Sector V, Salt Lake Electronics Complex, Kolkata 700091', phone: '+91 80100 70050', note: 'City office in Sector V.' },
  { key: 'ashram', label: 'Salt Lake: IEM Ashram', name: 'IEM Ashram Building', address: 'GN-34/2, Sector V, Salt Lake Electronics Complex, Kolkata 700091', phone: '+91 80100 70050', note: 'City office in Sector V.' },
];
const MODES = [
  { key: 'driving', label: 'Car', icon: Car }, { key: 'two-wheeler', label: 'Bike', icon: Bike },
  { key: 'transit', label: 'Bus / Metro', icon: Bus }, { key: 'walking', label: 'Walk', icon: Footprints },
];

const target = (p) => (p.lat ? `${p.lat},${p.lng}` : `${p.name}, ${p.address}`);
const km = (a, b) => { // straight-line distance, in kilometres
  const r = (x) => (x * Math.PI) / 180; const dLat = r(b.lat - a.lat); const dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

export default function CampusLocation() {
  const { t } = useLanguage();
  const toast = useToast();
  const [key, setKey] = useState('campus');
  const [mode, setMode] = useState('driving');
  const [me, setMe] = useState(null);
  const [locating, setLocating] = useState(false);
  const p = PLACES.find((x) => x.key === key);

  const directions = useMemo(() => {
    const u = new URL('https://www.google.com/maps/dir/');
    u.searchParams.set('api', '1');
    u.searchParams.set('destination', target(p));
    u.searchParams.set('travelmode', mode === 'two-wheeler' ? 'two-wheeler' : mode);
    if (me) u.searchParams.set('origin', `${me.lat},${me.lng}`); // without it Google Maps starts from the visitor's current location
    return u.toString();
  }, [p, mode, me]);
  const embed = `https://www.google.com/maps?q=${encodeURIComponent(target(p))}&z=15&output=embed`;
  const distance = me && p.lat ? km(me, p) : null;

  const locate = () => {
    if (!navigator.geolocation) { toast.error('Your browser cannot share its location.'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setLocating(false); },
      () => { setLocating(false); toast.error('Could not get your location. Allow location access, or use the directions button.'); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${p.name}, ${p.address}`); toast.success('Address copied'); } catch { toast.error('Could not copy. Select the address and copy it.'); }
  };
  const share = async () => {
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(target(p))}`;
    try { if (navigator.share) await navigator.share({ title: p.name, text: p.address, url }); else { await navigator.clipboard.writeText(url); toast.success('Map link copied'); } } catch { /* the person closed the share sheet */ }
  };

  return (
    <section className="py-14" id="location">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{t('Find us on campus')}</h2>
        <p className="mb-5 mt-1 text-slate-500">{t('UEM Kolkata, with directions from wherever you are')}</p>
        <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Locations">
          {PLACES.map((x) => (
            <button key={x.key} role="tab" aria-selected={key === x.key} onClick={() => setKey(x.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${key === x.key ? 'bg-brand-600 text-white shadow' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}>{x.label}</button>
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-5">
          <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm lg:col-span-3">
            <iframe key={embed} title={`Map of ${p.name}`} src={embed} className="h-80 w-full sm:h-[26rem]" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
          </div>
          <div className="card flex flex-col gap-4 lg:col-span-2">
            <div>
              <h3 className="flex items-start gap-2 font-semibold text-slate-900"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" /> {p.name}</h3>
              <p className="mt-1 text-sm text-slate-600">{p.address}</p>
              <p className="mt-1 text-xs text-slate-500">{p.note}</p>
            </div>
            <div>
              <p className="label mb-1">{t('How are you travelling?')}</p>
              <div className="grid grid-cols-4 gap-2">
                {MODES.map(({ key: k, label, icon: Icon }) => (
                  <button key={k} type="button" onClick={() => setMode(k)} aria-pressed={mode === k}
                    className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium transition ${mode === k ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}><Icon className="h-5 w-5" />{label}</button>
                ))}
              </div>
            </div>
            <a href={directions} target="_blank" rel="noopener noreferrer" className="btn-primary justify-center"><Navigation className="h-4 w-4" /> {t('Get directions')}</a>
            <button type="button" className="btn-outline justify-center" onClick={locate} disabled={locating}><LocateFixed className="h-4 w-4" /> {locating ? 'Finding you...' : me ? 'Location found' : 'Use my location'}</button>
            {distance !== null && <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">You are about <b>{distance < 10 ? distance.toFixed(1) : Math.round(distance)} km</b> from here in a straight line. Your route in Google Maps will start from where you are.</p>}
            <div className="flex flex-wrap gap-2 text-sm">
              <button type="button" className="btn-ghost btn-sm" onClick={copy}><Copy className="h-4 w-4" /> Copy address</button>
              <button type="button" className="btn-ghost btn-sm" onClick={share}><Share2 className="h-4 w-4" /> Share</button>
              <a className="btn-ghost btn-sm" href={`tel:${p.phone.replace(/\s/g, '')}`}><Phone className="h-4 w-4" /> Call</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
