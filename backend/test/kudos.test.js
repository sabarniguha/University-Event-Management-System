const test = require('node:test');
const assert = require('node:assert');
const K = require('../src/utils/kudos');
const base = { event: { status: 'PUBLISHED', startsAt: new Date(Date.now() - 3600000) }, fromId: 1, toId: 2, iAttended: true, targetIsOrganiser: false, targetAttended: true, sentSoFar: 0, already: false };

test('a normal kudos is allowed', () => assert.strictEqual(K.problem(base), null));
test('blocked cases', () => {
  assert.ok(K.problem({ ...base, toId: 1 }));
  assert.ok(K.problem({ ...base, iAttended: false }));
  assert.ok(K.problem({ ...base, targetAttended: false }));
  assert.strictEqual(K.problem({ ...base, targetAttended: false, targetIsOrganiser: true }), null);
  assert.ok(K.problem({ ...base, already: true }));
  assert.ok(K.problem({ ...base, sentSoFar: 5 }));
  assert.ok(K.problem({ ...base, event: { status: 'PUBLISHED', startsAt: new Date(Date.now() + 3600000) } }));
  assert.ok(K.problem({ ...base, event: { status: 'DRAFT', startsAt: new Date(0) } }));
});
test('message is cleaned and limited', () => {
  assert.ok(K.parseMessage('hi').error);
  assert.strictEqual(K.parseMessage('  Thanks   a lot\n').message, 'Thanks a lot');
  assert.strictEqual(K.parseMessage('x'.repeat(300)).message.length, 140);
});
