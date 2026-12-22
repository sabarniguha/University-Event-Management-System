const test = require('node:test');
const assert = require('node:assert');
const I = require('../src/utils/icebreakers');
const ev = { id: 7, title: 'Campus Hackathon', category: 'Technical', description: 'Build an app' };

test('same student gets the same card, other students differ', () => {
  const a = I.buildCard({ event: ev, userId: 1 });
  assert.deepStrictEqual(a, I.buildCard({ event: ev, userId: 1 }));
  assert.strictEqual(a.tasks.length, 6);
  assert.strictEqual(new Set(a.tasks).size, 6);
  assert.strictEqual(a.starters.length, 3);
  assert.notDeepStrictEqual(a.tasks, I.buildCard({ event: ev, userId: 2 }).tasks);
});
test('topic prompts appear for matching events', () => {
  const t = I.buildCard({ event: ev, userId: 1 }).tasks;
  assert.ok(t.some((x) => /shipped an app|language/.test(x)));
});
test('starters are the same for everyone at an event', () => {
  assert.deepStrictEqual(I.buildCard({ event: ev, userId: 1 }).starters, I.buildCard({ event: ev, userId: 9 }).starters);
});
