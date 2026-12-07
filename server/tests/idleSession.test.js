import assert from 'node:assert/strict';
import test from 'node:test';

import { isSessionIdle } from '../src/features/access/idleSession.js';

test('only account sessions lock after ten minutes of inactivity', () => {
  const created_at = new Date('2026-12-07T10:00:00Z');
  const account = { access_type: 'user', created_at, last_activity_at: created_at };
  assert.equal(isSessionIdle(account, new Date('2026-12-07T10:09:59Z')), false);
  assert.equal(isSessionIdle(account, new Date('2026-12-07T10:10:04Z')), false);
  assert.equal(isSessionIdle(account, new Date('2026-12-07T10:10:05Z')), true);
  assert.equal(isSessionIdle({ ...account, access_type: 'share' }, new Date('2026-12-08T10:10:00Z')), false);
  assert.equal(isSessionIdle({ ...account, last_activity_at: null }, new Date('2026-12-07T10:10:05Z')), true);
});
