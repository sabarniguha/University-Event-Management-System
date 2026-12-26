const crypto = require('crypto');

// Guest pass rules (pure helpers).
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => 'G-' + Array.from(crypto.randomBytes(8), (b) => ALPHABET[b % ALPHABET.length]).join('');
const normCode = (v) => { const c = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.startsWith('G') ? `G-${c.slice(1, 9)}` : ''; };
const clean = (v, max) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function parseGuest(b = {}) {
  const guestName = clean(b.guestName, 60);
  if (guestName.length < 2) return { error: 'Enter your guest\'s name.' };
  return { data: { guestName, guestContact: clean(b.guestContact, 60) || null } };
}

function parseConfig(b = {}) {
  const perStudent = Number(b.perStudent ?? 1);
  if (!Number.isInteger(perStudent) || perStudent < 1 || perStudent > 3) return { error: 'Guests per student must be 1 to 3.' };
  let totalLimit = null;
  if (b.totalLimit !== null && b.totalLimit !== undefined && b.totalLimit !== '') {
    totalLimit = Number(b.totalLimit);
    if (!Number.isInteger(totalLimit) || totalLimit < 1 || totalLimit > 5000) return { error: 'Total guest limit must be a whole number from 1 to 5000, or empty for no limit.' };
  }
  return { data: { enabled: b.enabled === true, perStudent, totalLimit } };
}

// Why a student can not add a guest (null = fine). `active` counts passes that are not cancelled.
function issueProblem({ event, config, reg, hostActive, totalActive, now = new Date() }) {
  if (!event || event.status !== 'PUBLISHED') return 'This event is not open.';
  if (new Date(event.endsAt) < now) return 'This event has ended.';
  if (!config || !config.enabled) return 'This event does not allow guests.';
  if (!reg || reg.status !== 'REGISTERED') return 'Only students with a confirmed seat can bring a guest.';
  if (hostActive >= config.perStudent) return `You can bring up to ${config.perStudent} guest${config.perStudent === 1 ? '' : 's'}.`;
  if (config.totalLimit && totalActive >= config.totalLimit) return 'The guest list for this event is full.';
  return null;
}

module.exports = { newCode, normCode, parseGuest, parseConfig, issueProblem };
