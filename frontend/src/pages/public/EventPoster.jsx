import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, CalendarDays, MapPin, Printer, Video } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { Loader } from '../../components/common/Ui.jsx';
import { mediaUrl } from '../../services/api.js';
import { gradientFor } from '../../components/events/EventCard.jsx';
import { fmtDate, money } from '../../utils/format.js';

// A printable one-page poster for a published event with a QR code that opens the event page. Print it or save as PDF.
export default function EventPoster() {
  const { id } = useParams();
  const { data, loading, error } = useFetch(`/events/${id}`);
  if (loading && !data) return <Loader />;
  const event = data?.event;
  if (error || !event || event.status !== 'PUBLISHED') {
    return <div className="mx-auto max-w-md px-4 py-16 text-center"><p className="text-slate-600">A poster is only available for published events.</p><Link className="btn-primary mt-4 inline-flex" to="/events">Browse events</Link></div>;
  }
  const url = `${window.location.origin}/events/${event.id}`;
  const online = event.mode === 'ONLINE';

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:bg-white print:py-0">
      <style>{'@media print { @page { size: A4; margin: 0 } body { background: #fff } }'}</style>
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between px-4 print:hidden">
        <Link to={`/events/${event.id}`} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:underline"><ArrowLeft className="h-4 w-4" /> Back to the event</Link>
        <button className="btn-primary inline-flex items-center gap-1" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print or save as PDF</button>
      </div>

      <article className="mx-auto flex min-h-[297mm] max-w-[210mm] flex-col overflow-hidden bg-white shadow-lift print:min-h-[297mm] print:max-w-none print:shadow-none" aria-label={`Poster for ${event.title}`}>
        {event.bannerUrl
          ? <img src={mediaUrl(event.bannerUrl)} alt="" className="h-[90mm] w-full object-cover" />
          : <div className={`flex h-[90mm] items-center justify-center bg-gradient-to-br ${gradientFor(event)} text-[40mm] font-bold leading-none text-white/70`}>{event.title.charAt(0)}</div>}
        <div className="flex flex-1 flex-col px-[14mm] py-[10mm]">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">{event.category}{event.eventType ? ` · ${event.eventType}` : ''}</p>
          <h1 className="mt-2 text-4xl font-extrabold leading-tight text-slate-900">{event.title}</h1>
          <ul className="mt-6 space-y-3 text-lg text-slate-700">
            <li className="flex items-start gap-3"><CalendarDays className="mt-1 h-5 w-5 shrink-0 text-brand-600" /> <span>{fmtDate(event.startsAt)}<span className="block text-sm text-slate-500">until {fmtDate(event.endsAt)}</span></span></li>
            <li className="flex items-start gap-3">{online ? <Video className="mt-1 h-5 w-5 shrink-0 text-brand-600" /> : <MapPin className="mt-1 h-5 w-5 shrink-0 text-brand-600" />} <span>{online ? 'Online event' : event.venue}</span></li>
          </ul>
          <p className="mt-4 text-lg font-semibold text-slate-900">{money(event.fee)}{event.capacity ? ` · ${event.capacity} seats` : ''}</p>
          {event.description && <p className="mt-4 line-clamp-4 text-slate-600">{event.description}</p>}

          <div className="mt-auto flex items-center gap-6 rounded-2xl border-2 border-slate-900 p-5">
            <QRCodeSVG value={url} size={150} level="M" includeMargin />
            <div>
              <p className="text-2xl font-extrabold text-slate-900">Scan to register</p>
              <p className="mt-1 text-sm text-slate-600">Point your phone camera at the code, or visit</p>
              <p className="mt-1 break-all text-sm font-semibold text-brand-700">{url.replace(/^https?:\/\//, '')}</p>
            </div>
          </div>
          <p className="mt-3 text-center text-xs text-slate-400">Organised by {event.organizer?.name} · UniEvents</p>
        </div>
      </article>
    </div>
  );
}
