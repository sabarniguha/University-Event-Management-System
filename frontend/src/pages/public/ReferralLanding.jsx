import { useEffect } from 'react';
import { Navigate, useParams } from 'react-router-dom';

// A friend's invite link (/r/<code>): remember the code, then send the visitor to sign up. The code is used after they sign in.
export default function ReferralLanding() {
  const { code } = useParams();
  useEffect(() => { try { if (code) localStorage.setItem('uem_ref', String(code).slice(0, 30)); } catch (e) { /* storage blocked: the link just will not count */ } }, [code]);
  return <Navigate to="/register" replace />;
}
