// Event materials rules (pure, no database).
const KINDS = ['SLIDES', 'NOTES', 'VIDEO', 'FORM', 'LINK'];
const clean = (v, max) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// Only web links (http or https) are accepted, so nothing like javascript: can ever be stored.
function safeUrl(input) {
  const raw = String(input || '').trim();
  if (raw.length < 8 || raw.length > 500) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (u.username || u.password) return null;
    return u.toString();
  } catch (e) { return null; }
}

function parseItem(body) {
  const b = body || {};
  const title = clean(b.title, 100);
  if (title.length < 2) return { error: 'Give the material a title.' };
  const url = safeUrl(b.url);
  if (!url) return { error: 'Enter a full web link starting with https://' };
  const kind = KINDS.includes(b.kind) ? b.kind : 'LINK';
  return { data: { title, url, kind, note: clean(b.note, 200) || null } };
}

module.exports = { KINDS, clean, safeUrl, parseItem };
