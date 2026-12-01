// SMS and WhatsApp through Twilio's REST API. Off until these are set on the server:
//   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_SMS_FROM (a number or messaging service id)
//   and/or TWILIO_WHATSAPP_FROM (for example whatsapp:+14155238886).
// Nothing here ever throws; a failed send just returns false.

const configured = () => ({
  sms: Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_SMS_FROM),
  whatsapp: Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM),
});

// "98300 12345", "+91 98300 12345" and "919830012345" all become +919830012345. Anything else that does not look like a phone is rejected.
function normalizePhone(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  const digits = s.replace(/\D/g, '');
  if (s.startsWith('+')) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits[2])) return `+${digits}`;
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits[1])) return `+91${digits.slice(1)}`;
  return null;
}

async function send(channel, to, body) {
  const c = configured();
  if (!c[channel]) return false;
  const from = channel === 'whatsapp' ? process.env.TWILIO_WHATSAPP_FROM : process.env.TWILIO_SMS_FROM;
  const form = new URLSearchParams({ To: channel === 'whatsapp' ? `whatsapp:${to}` : to, Body: body });
  // A messaging service id starts with MG; anything else is treated as a sender number.
  form.set(/^MG/.test(from) ? 'MessagingServiceSid' : 'From', from);
  try {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) console.error(`[messaging] ${channel} send failed with status ${res.status}`);
    return res.ok;
  } catch (e) {
    console.error(`[messaging] ${channel} send failed:`, e.message);
    return false;
  }
}

module.exports = { configured, normalizePhone, sendSms: (to, body) => send('sms', to, body), sendWhatsapp: (to, body) => send('whatsapp', to, body) };
