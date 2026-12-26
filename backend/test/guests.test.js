const test = require('node:test');
const assert = require('node:assert');
const G = require('../src/utils/guests');
const ok = { event: { status: 'PUBLISHED', endsAt: new Date(Date.now() + 3600000) }, config: { enabled: true, perStudent: 1, totalLimit: 10 }, reg: { status: 'REGISTERED' }, hostActive: 0, totalActive: 0 };

test('codes look right and are parsed forgivingly', () => {
  assert.match(G.newCode(), /^G-[A-HJ-NP-Z2-9]{8}$/);
  assert.strictEqual(G.normCode(' g-abcd 2345 '), 'G-ABCD2345');
  assert.strictEqual(G.normCode('XYZ'), '');
});
test('who may add a guest', () => {
  assert.strictEqual(G.issueProblem(ok), null);
  assert.ok(G.issueProblem({ ...ok, config: { enabled: false, perStudent: 1 } }));
  assert.ok(G.issueProblem({ ...ok, config: null }));
  assert.ok(G.issueProblem({ ...ok, reg: { status: 'WAITLISTED' } }));
  assert.ok(G.issueProblem({ ...ok, reg: null }));
  assert.ok(G.issueProblem({ ...ok, hostActive: 1 }));
  assert.ok(G.issueProblem({ ...ok, totalActive: 10 }));
  assert.ok(G.issueProblem({ ...ok, event: { status: 'PUBLISHED', endsAt: new Date(0) } }));
});
test('input is validated', () => {
  assert.ok(G.parseGuest({ guestName: 'a' }).error);
  assert.strictEqual(G.parseGuest({ guestName: ' Ravi  K ' }).data.guestName, 'Ravi K');
  assert.ok(G.parseConfig({ perStudent: 5 }).error);
  assert.ok(G.parseConfig({ totalLimit: 0 }).error);
  assert.deepStrictEqual(G.parseConfig({ enabled: true, perStudent: 2, totalLimit: '' }).data, { enabled: true, perStudent: 2, totalLimit: null });
});
