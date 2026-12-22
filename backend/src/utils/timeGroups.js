const crypto = require('crypto');
const T = require('./timetable');

const MAX_MEMBERS = 8;
const MAX_GROUPS = 10;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.randomBytes(6), (b) => ALPHABET[b % ALPHABET.length]).join('');
const cleanName = (v) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
const normCode = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

// Events where none of the members has a class. `slotsByUser` is a Map(userId -> slots).
function commonFree(events, slotsByUser) {
  const lists = [...slotsByUser.values()];
  return events.filter((e) => lists.every((slots) => T.clashes(slots, e.startsAt, e.endsAt).length === 0));
}

module.exports = { MAX_MEMBERS, MAX_GROUPS, newCode, cleanName, normCode, commonFree };
