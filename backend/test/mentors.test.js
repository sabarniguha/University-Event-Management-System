const test = require('node:test');
const assert = require('node:assert');
const M = require('../src/utils/mentors');

test('profile needs a headline and a topic; topics are tidied', () => {
  assert.ok(M.parseProfile({ headline: 'hi', topics: 'a' }).error);
  assert.ok(M.parseProfile({ headline: 'Data analyst, 2022', topics: '' }).error);
  const ok = M.parseProfile({ headline: 'Data analyst, 2022', topics: 'ML, ml,  Placements ,a,b,c,d,e' });
  assert.deepStrictEqual(ok.data.topics, ['ml', 'placements', 'a', 'b', 'c', 'd']);
});
test('request message and rules', () => {
  assert.ok(M.parseRequest({ message: 'help' }).error);
  const mentor = { userId: 2, active: true };
  assert.strictEqual(M.requestProblem({ mentor, studentId: 1, existing: null, pending: 0 }), null);
  assert.ok(M.requestProblem({ mentor: { ...mentor, active: false }, studentId: 1, pending: 0 }));
  assert.ok(M.requestProblem({ mentor, studentId: 2, pending: 0 }));
  assert.ok(M.requestProblem({ mentor, studentId: 1, existing: {}, pending: 0 }));
  assert.ok(M.requestProblem({ mentor, studentId: 1, pending: 5 }));
});
