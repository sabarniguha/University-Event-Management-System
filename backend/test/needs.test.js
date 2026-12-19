const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const N = require(R('utils/needs.js'));

test('cleanAnswers keeps only the asked questions and validates them', () => {
  assert.deepStrictEqual(N.cleanAnswers({ askShirt: true }, { food: 'VEG', shirtSize: 'm' }).data, { shirtSize: 'M' });
  assert.ok(N.cleanAnswers({ askFood: true }, { food: 'PIZZA' }).error);
  assert.ok(N.cleanAnswers({ askShirt: true }, { shirtSize: 'HUGE' }).error);
  const r = N.cleanAnswers({ askFood: true, askAccess: true }, { food: 'JAIN', allergies: ' nuts \n', accessNeeds: 'x'.repeat(500) });
  assert.strictEqual(r.data.allergies, 'nuts');
  assert.strictEqual(r.data.accessNeeds.length, 200);
});

const rows = [
  { name: 'Ann', email: 'a@u', food: 'VEG', allergies: 'nuts', shirtSize: 'M', accessNeeds: null },
  { name: 'Bea', email: 'b@u', food: 'VEG', allergies: null, shirtSize: 'L', accessNeeds: 'Wheelchair, "ramp"' },
  { name: 'Cy', email: 'c@u', food: null, allergies: null, shirtSize: null, accessNeeds: null },
];

test('summarize counts each option and the people who did not answer', () => {
  const s = N.summarize({ askFood: true, askShirt: true, askAccess: true }, rows);
  assert.strictEqual(s.seats, 3);
  assert.strictEqual(s.food.counts.find((c) => c.value === 'VEG').count, 2);
  assert.strictEqual(s.food.unanswered, 1);
  assert.strictEqual(s.shirt.counts.find((c) => c.value === 'L').count, 1);
  assert.strictEqual(s.shirt.unanswered, 1);
  assert.deepStrictEqual(s.allergies, [{ name: 'Ann', note: 'nuts' }]);
  assert.strictEqual(s.access.length, 1);
  assert.strictEqual(N.summarize({ askShirt: true }, rows).food, undefined);
});

test('csv has only the asked columns and escapes quotes', () => {
  const csv = N.toCsv({ askFood: true, askAccess: true }, rows);
  assert.strictEqual(csv.split('\n')[0], 'Name,Email,Food,Allergies,Accessibility');
  assert.ok(csv.includes('"Wheelchair, ""ramp"""'));
  assert.ok(!csv.includes('T-shirt'));
});

let cfg, answers, regs, notified;
const reset = () => { cfg = null; answers = []; regs = { 1: 'REGISTERED', 2: 'CANCELLED' }; notified = []; };
reset();
const event = { id: 5, title: 'Fest', status: 'PUBLISHED' };
stub('utils/prismaClient.js', {
  eventNeedsConfig: { findUnique: async () => cfg, upsert: async (a) => { cfg = { eventId: 5, ...a.create, ...a.update }; return cfg; } },
  registration: {
    findUnique: async (a) => (regs[a.where.eventId_userId.userId] ? { status: regs[a.where.eventId_userId.userId] } : null),
    findMany: async (a) => (a.where.status === 'REGISTERED' ? [{ userId: 1, user: { id: 1, name: 'Ann', email: 'a@u' } }] : [{ userId: 1 }, { userId: 3 }]),
  },
  registrationNeeds: {
    findUnique: async (a) => answers.find((x) => x.userId === a.where.eventId_userId.userId) || null,
    findMany: async () => answers,
    upsert: async (a) => { const k = a.where.eventId_userId.userId; const ex = answers.find((x) => x.userId === k); if (ex) Object.assign(ex, a.update); else answers.push({ userId: k, ...a.create }); return {}; },
  },
});
stub('utils/notify.js', { notify: async (d, ids, p) => notified.push({ ids, p }), notifyAdmins: async () => {} });
stub('utils/audit.js', { audit: async () => {} });
stub('utils/access.js', { loadManagedEvent: async (id, u) => { if (u.id !== 9) { const e = new Error('no'); e.status = 403; throw e; } return event; } });
const C = require(R('controllers/needsController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, send: resolve, setHeader() {}, status() { return this; } }, reject));
const code = (e) => e.status || e.statusCode;
const P = { eventId: '5' };

test('nothing is asked until the organiser turns a question on', async () => {
  reset();
  assert.strictEqual((await call(C.mine, { user: { id: 1 }, params: P })).eligible, false);
  await assert.rejects(call(C.saveMine, { user: { id: 1 }, params: P, body: { food: 'VEG' } }), (e) => code(e) === 409);
});

test('turning questions on notifies seat holders; students answer and can edit', async () => {
  reset();
  await call(C.saveConfig, { user: { id: 9 }, params: P, body: { askFood: true, askShirt: false, askAccess: false } });
  assert.deepStrictEqual(notified[0].ids, [1, 3]);
  await call(C.saveMine, { user: { id: 1 }, params: P, body: { food: 'JAIN' } });
  await call(C.saveMine, { user: { id: 1 }, params: P, body: { food: 'VEG' } });
  assert.strictEqual((await call(C.mine, { user: { id: 1 }, params: P })).mine.food, 'VEG');
  await assert.rejects(call(C.saveMine, { user: { id: 2 }, params: P, body: { food: 'VEG' } }), (e) => code(e) === 403);
  await assert.rejects(call(C.saveMine, { user: { id: 7 }, params: P, body: { food: 'VEG' } }), (e) => code(e) === 403);
});

test('only managers see the summary and the csv', async () => {
  reset();
  await call(C.saveConfig, { user: { id: 9 }, params: P, body: { askFood: true, askShirt: false, askAccess: false } });
  await call(C.saveMine, { user: { id: 1 }, params: P, body: { food: 'VEG' } });
  const s = await call(C.summary, { user: { id: 9 }, params: P });
  assert.strictEqual(s.summary.food.counts.find((c) => c.value === 'VEG').count, 1);
  await assert.rejects(call(C.summary, { user: { id: 1 }, params: P }), (e) => code(e) === 403);
  const csv = await call(C.exportCsv, { user: { id: 9 }, params: P });
  assert.ok(csv.includes('Vegetarian'));
});
