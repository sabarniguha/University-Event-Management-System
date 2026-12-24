// Learning journal rules (pure helpers).
const MAX = 1500;
const parseNote = (v) => {
  const text = String(v || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX);
  return text.length < 3 ? { error: 'Write at least a few words.' } : { text };
};
// Notes open once the event has started, for students who joined it.
const canWrite = ({ event, reg, now = new Date() }) => Boolean(event && reg && reg.status === 'REGISTERED' && new Date(event.startsAt) <= now);
module.exports = { MAX, parseNote, canWrite };
