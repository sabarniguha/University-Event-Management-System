import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Linkedin, Link2, Printer } from 'lucide-react';
import { downloadFile } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';
import useFetch from '../../hooks/useFetch.js';
import CertificateSheet from '../../components/tickets/CertificateSheet.jsx';
import { ErrorBox, Loader } from '../../components/common/Ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

// Opens LinkedIn's "add certification" form already filled in (name, issuer, date, verification link and ID).
const linkedInUrl = (c) => {
  const d = new Date(c.issuedAt);
  const q = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: `${c.eventTitle} - ${c.title}`.slice(0, 100),
    organizationName: 'UniEvents',
    issueYear: String(d.getFullYear()),
    issueMonth: String(d.getMonth() + 1),
    certUrl: `${window.location.origin}/verify/${c.certificateId}`,
    certId: c.certificateId,
  });
  return `https://www.linkedin.com/profile/add?${q.toString()}`;
};

// Shows one certificate. "Download PDF" fetches a server-generated PDF; "Print" uses the browser.
export default function CertificateView() {
  const { certificateId } = useParams();
  const toast = useToast();
  const { user } = useAuth();
  const { data, loading, error } = useFetch(`/certificates/${certificateId}`);
  if (loading) return <Loader />;
  if (!data) return <ErrorBox message={error || 'Certificate not found'} />;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to={-1} className="btn-ghost"><ArrowLeft className="h-4 w-4" /> Back</Link>
        <div className="flex gap-2">
          <Link to={`/verify/${data.certificate.certificateId}`} className="btn-outline">Verification page</Link>
          {user?.role === 'STUDENT' && !data.certificate.revoked && (
            <>
              <a className="btn-outline" href={linkedInUrl(data.certificate)} target="_blank" rel="noopener noreferrer"><Linkedin className="h-4 w-4" /> Add to LinkedIn</a>
              <button className="btn-outline" onClick={() => navigator.clipboard.writeText(`${window.location.origin}/verify/${data.certificate.certificateId}`).then(() => toast.success('Verification link copied'), () => toast.error('Could not copy the link'))}><Link2 className="h-4 w-4" /> Copy link</button>
            </>
          )}
          <button className="btn-outline" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print</button>
          {!data.certificate.revoked && (
            <button className="btn-primary" onClick={() => downloadFile(`/certificates/${certificateId}/pdf`, `certificate-${certificateId}.pdf`).catch((e) => toast.error(errMsg(e)))}><Download className="h-4 w-4" /> Download PDF</button>
          )}
        </div>
      </div>
      {data.certificate.revoked && <p className="mb-3 rounded-xl bg-red-100 px-4 py-3 text-sm text-red-700 print:hidden">This certificate has been revoked.</p>}
      <CertificateSheet cert={data.certificate} />
    </div>
  );
}
