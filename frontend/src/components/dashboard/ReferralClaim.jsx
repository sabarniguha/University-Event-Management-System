import { useEffect } from 'react';
import api from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

// Runs once on the student's home page: if they arrived through an invite link, tell the server (the code is then forgotten).
export default function ReferralClaim() {
  const toast = useToast();
  useEffect(() => {
    let code = null;
    try { code = localStorage.getItem('uem_ref'); } catch (e) { return; }
    if (!code) return;
    const forget = () => { try { localStorage.removeItem('uem_ref'); } catch (e) { /* ignore */ } };
    api.post('/referrals/claim', { code })
      .then((r) => { forget(); toast.success(`You joined through ${r.data.referrer}'s invite. Attend an event to earn ${r.data.bonus} bonus points.`); })
      .catch(() => forget());
  }, [toast]);
  return null;
}
