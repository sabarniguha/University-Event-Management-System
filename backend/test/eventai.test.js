const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = (p) => path.resolve(__dirname, '../src', p);
const stub = (p, exports) => { const f = require.resolve(R(p)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

stub('utils/prismaClient.js', { eventCategory: { findMany: async () => [{ name: 'General' }, { name: 'Technical' }] } });
const A = require(R('utils/eventAi.js'));
const C = require(R('controllers/eventAiController.js'));
const call = (fn, req) => new Promise((resolve, reject) => fn(req, { json: resolve, status() { return this; } }, reject));
const ctx = { now: '2026-12-13T10:00', categories: ['General', 'Technical'] };

test('extractJson finds the object inside fences and chatter, and rejects junk', () => {
  assert.strictEqual(A.extractJson('Sure!\n```json\n{"title":"Hack"}\n```').title, 'Hack');
  assert.strictEqual(A.extractJson('no json here'), null);
  assert.strictEqual(A.extractJson('{broken'), null);
});

test('clean keeps valid values and fixes bad ones', () => {
  const e = A.clean({ title: ' Hack Night ', description: 'A long night of building things.', category: 'technical', eventType: 'competition', mode: 'hybrid', department: 'Mars',
    startsAt: '2026-12-20T10:00', endsAt: '2026-12-20T09:00', registrationDeadline: '2026-12-25T10:00', capacity: '250.4', fee: -5, teamMin: 4, teamMax: 2,
    agenda: [{ time: '10:00', title: 'Kick-off' }, { title: '' }, null], speakers: [{ name: '' }], faqs: [{ question: 'Q?', answer: 'A.' }, { question: 'x' }] }, ctx);
  assert.strictEqual(e.title, 'Hack Night');
  assert.strictEqual(e.category, 'Technical');
  assert.strictEqual(e.eventType, 'Competition');
  assert.strictEqual(e.mode, 'HYBRID');
  assert.strictEqual(e.department, '');
  assert.strictEqual(e.startsAt, '2026-12-20T10:00');
  assert.strictEqual(e.endsAt, '2026-12-20T13:00'); // end before start -> 3 hours after start
  assert.strictEqual(e.registrationDeadline, ''); // deadline after start is dropped
  assert.strictEqual(e.capacity, 250);
  assert.strictEqual(e.fee, 0);
  assert.ok(e.teamMax >= e.teamMin);
  assert.strictEqual(e.agenda.length, 1);
  assert.strictEqual(e.speakers.length, 0);
  assert.strictEqual(e.faqs.length, 1);
});

test('a missing or past date becomes about two weeks from now', () => {
  const e = A.clean({ title: 'T', description: 'D', startsAt: '2020-01-01T10:00' }, ctx);
  assert.strictEqual(e.startsAt, '2026-12-27T10:00');
  assert.strictEqual(e.venue, 'To be announced');
});

test('unknown category falls back to General', () => {
  assert.strictEqual(A.clean({ category: 'Weird' }, ctx).category, 'General');
});

test('generate refuses without a key, and checks the prompt', async () => {
  delete process.env.GROQ_API_KEY;
  await assert.rejects(call(C.generate, { user: { id: 1 }, body: { prompt: 'A coding contest next Friday' } }), (e) => (e.status || e.statusCode) === 503);
  await assert.rejects(call(C.generate, { user: { id: 1 }, body: { prompt: 'hi' } }));
});

test('generate returns a cleaned event from the model reply', async () => {
  process.env.GROQ_API_KEY = 'k';
  const real = global.fetch;
  global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '{"title":"Hack Night","description":"Build things all night long.","category":"Technical","startsAt":"2026-12-20T18:00","endsAt":"2026-12-20T22:00","capacity":80}' } }] }) });
  try {
    const r = await call(C.generate, { user: { id: 1 }, body: { prompt: 'A hack night for juniors', now: '2026-12-13T10:00' } });
    assert.strictEqual(r.event.title, 'Hack Night');
    assert.strictEqual(r.event.category, 'Technical');
    assert.strictEqual(r.event.capacity, 80);
  } finally { global.fetch = real; delete process.env.GROQ_API_KEY; }
});

test('generate reports a bad model reply as an error', async () => {
  process.env.GROQ_API_KEY = 'k';
  const real = global.fetch;
  global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'sorry' } }] }) });
  try {
    await assert.rejects(call(C.generate, { user: { id: 1 }, body: { prompt: 'A hack night for juniors' } }), (e) => (e.status || e.statusCode) === 502);
  } finally { global.fetch = real; delete process.env.GROQ_API_KEY; }
});

test('department Other is never kept, and agenda times are plain clock times', () => {
  const e = A.clean({ department: 'Other', agenda: [{ time: '2026-12-27T09:00', title: 'Welcome' }, { time: '15:30', title: 'Demo' }, { time: 'Noon', title: 'Lunch' }] }, ctx);
  assert.strictEqual(e.department, '');
  assert.deepStrictEqual(e.agenda.map((a) => a.time), ['9:00 AM', '3:30 PM', 'Noon']);
});
