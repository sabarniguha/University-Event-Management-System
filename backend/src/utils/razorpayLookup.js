// Asks Razorpay what happened to an order, so a payment that is stuck as "pending" here can be settled.
const razorpay = require('./razorpay');

// Returns the payments attempted for an order: [{ id, status }]. Throws on failure.
async function orderPayments(orderId) {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const res = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}/payments`, {
    headers: { Authorization: `Basic ${auth}` },
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !Array.isArray(body.items)) throw new Error(body?.error?.description || `Razorpay returned ${res.status}`);
  return body.items.map((p) => ({ id: p.id, status: p.status }));
}

// captured -> PAID; authorized (paid but not captured) -> AUTHORIZED; only failed attempts -> FAILED; nothing -> NONE.
function outcome(items) {
  const list = items || [];
  const ok = list.find((p) => p.status === 'captured');
  if (ok) return { result: 'PAID', paymentId: ok.id };
  const auth = list.find((p) => p.status === 'authorized');
  if (auth) return { result: 'AUTHORIZED', paymentId: auth.id };
  if (list.length > 0 && list.every((p) => p.status === 'failed')) return { result: 'FAILED' };
  return { result: 'NONE' };
}

module.exports = { orderPayments, outcome, enabled: razorpay.enabled };
