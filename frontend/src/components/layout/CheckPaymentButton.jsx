import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import api from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { errMsg } from '../../utils/format.js';

const MESSAGE = {
  NONE: 'Razorpay has no completed payment for this yet. If money was deducted, wait a few minutes and check again. Banks sometimes take a while.',
  FAILED: 'This payment failed at Razorpay, so you were not charged. You can pay again from the event page.',
  AUTHORIZED: 'Razorpay received the payment but has not captured it yet. Please check again in a few minutes, or contact the admin.',
};

// For a payment stuck as "pending": asks the server to check with Razorpay and finish it if the money arrived.
// It checks once by itself when the page opens, and again whenever the student presses the button.
export default function CheckPaymentButton({ paymentId, onPaid }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const ran = useRef(false);

  const run = async (manual) => {
    setBusy(true);
    try {
      const { data } = await api.post(`/payment-check/${paymentId}`);
      if (data.result === 'PAID') { toast.success('Payment confirmed. You are registered.'); onPaid && onPaid(); }
      else if (manual) toast.error(MESSAGE[data.result] || MESSAGE.NONE);
    } catch (e) { if (manual) toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  useEffect(() => { if (!ran.current) { ran.current = true; run(false); } }); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <button className="btn-outline btn-sm" disabled={busy} onClick={() => run(true)}>
      <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} /> {busy ? 'Checking...' : 'I already paid, check'}
    </button>
  );
}
