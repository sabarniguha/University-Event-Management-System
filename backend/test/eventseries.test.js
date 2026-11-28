const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const source = { id: 1, title: 'Club', venue: 'Hall A', mode: 'OFFLINE', status: 'PUBLISHED', seriesId: null, organizerId: 9, capacity: 30, fee: 0, featured: true,
  startsAt: new Date(Date.now() + 7 * 864e5), endsAt: new Date(Date.now() + 7 * 864e5 + 36e5), registrationDeadline: null, earlyBirdUntil: null, createdAt: new Date(), updatedAt: new Date() };
let created = []; let updated = []; let many = null; let notified = []; let approval = false;
const tx = {
  eventSeries: { create: async (a) => ({ id: 50, ...a.data }) },
  event: { update: async (a) => { updated.push(a); return {}; }, create: async (a) => { created.push(a.data); return {}; } },
};
stub('utils/prismaClient.js', {
  $transaction: async (fn) => fn(tx),
  eventSeries: { findUnique: async () => ({ id: 50, title: 'Club', frequency: 'WEEKLY', ownerId: 9, events: [{ ...source, seriesId: 50 }, { id: 2, status: 'DRAFT', endsAt: new Date(Date.now() + 9e8), title: 'Club', organizerId: 9 }, { id: 3, status: 'PUBLISHED', endsAt: new Date(Date.now() + 9e8), organizerId: 9 }] }) },
  event: { updateMany: async (a) => { many = a; return {}; }, deleteMany: async () => ({ count: 1 }) },
});
stub('utils/access.js', { loadManagedEvent: async () => source, canManageEvent: () => true });
stub('utils/audit.js', { audit: async () => {} });
stub('utils/notify.js', { notifyAdmins: async (_d, p) => { notified.push(p); }, notify: async () => {} });
stub('utils/followers.js', { notifyFollowers: () => {} });
stub('utils/settings.js', { getSettings: async () => ({ requireEventApproval: approval }) });
stub('utils/venueClash.js', { findClashes: async () => [] });
const c = require(R('controllers/eventSeriesController.js'));
const run = (h, req) => new Promise((resolve, reject) => { const res = { statusCode: 200, status(n) { this.statusCode = n; return this; }, json(b) { resolve({ code: this.statusCode, body: b }); } }; h({ user: { id: 9, role: 'ORGANIZER', name: 'O' }, params: {}, query: {}, body: {}, ...req }, res, reject); });

test('creating a series keeps the chosen event as number 1 and adds the rest as drafts', async () => {
  const r = await run(c.create, { body: { eventId: 1, frequency: 'WEEKLY', count: 4 } });
  assert.strictEqual(r.code, 201);
  assert.strictEqual(updated[0].data.seriesId, 50);
  assert.strictEqual(created.length, 3);
  assert.ok(created.every((d) => d.status === 'DRAFT' && d.seriesId === 50 && d.organizerId === 9 && d.featured === false));
  assert.strictEqual(created[1].startsAt.getTime() - created[0].startsAt.getTime(), 7 * 864e5);
});

test('rejects too few or too many occurrences', async () => {
  await assert.rejects(run(c.create, { body: { eventId: 1, frequency: 'WEEKLY', count: 1 } }));
  await assert.rejects(run(c.create, { body: { eventId: 1, frequency: 'WEEKLY', count: 40 } }));
});

test('publish-all publishes drafts directly, or sends them for approval when the platform requires it', async () => {
  approval = false; notified = [];
  let r = await run(c.publishAll, { params: { id: '50' } });
  assert.strictEqual(r.body.published, 1); assert.strictEqual(many.data.status, 'PUBLISHED'); assert.deepStrictEqual(many.where.id.in, [2]);
  approval = true;
  r = await run(c.publishAll, { params: { id: '50' } });
  assert.strictEqual(r.body.submitted, 1); assert.strictEqual(many.data.status, 'PENDING_APPROVAL'); assert.strictEqual(notified.length, 1);
});

test('preview lists every date and marks the original', async () => {
  const r = await run(c.preview, { query: { eventId: '1', frequency: 'MONTHLY', count: '3' } });
  assert.strictEqual(r.body.dates.length, 3); assert.ok(r.body.dates[0].original && !r.body.dates[1].original);
});

test('preview also refuses an event that has already ended, so the organiser finds out before creating', async () => {
  const past = { ...source, startsAt: new Date(Date.now() - 3 * 864e5), endsAt: new Date(Date.now() - 2 * 864e5) };
  stub('utils/access.js', { loadManagedEvent: async () => past, canManageEvent: () => true });
  delete require.cache[R('controllers/eventSeriesController.js')];
  const fresh = require(R('controllers/eventSeriesController.js'));
  await assert.rejects(run(fresh.preview, { query: { eventId: '1', frequency: 'WEEKLY', count: '3' } }), /already ended/);
});
