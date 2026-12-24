const test = require('node:test');
const assert = require('node:assert');
const J = require('../src/utils/journal');
const started = { startsAt: new Date(Date.now() - 1000) };
const future = { startsAt: new Date(Date.now() + 3600000) };

test('notes are cleaned and limited', () => {
  assert.ok(J.parseNote('hi').error);
  assert.strictEqual(J.parseNote('  a\r\n\n\n\nb  ').text, 'a\n\nb');
  assert.strictEqual(J.parseNote('x'.repeat(3000)).text.length, J.MAX);
});
test('only joined students of started events may write', () => {
  assert.strictEqual(J.canWrite({ event: started, reg: { status: 'REGISTERED' } }), true);
  assert.strictEqual(J.canWrite({ event: future, reg: { status: 'REGISTERED' } }), false);
  assert.strictEqual(J.canWrite({ event: started, reg: { status: 'CANCELLED' } }), false);
  assert.strictEqual(J.canWrite({ event: started, reg: null }), false);
});
