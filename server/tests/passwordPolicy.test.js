import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createAccountSchema,
  updateAccountSchema,
} from '../src/features/permissions/permissions.routes.js';

const account = { username: 'qa', display_name: 'QA', permissions: [] };

test('account creation accepts eight characters and rejects seven', () => {
  assert.equal(
    createAccountSchema.safeParse({ ...account, password: '12345678' }).success,
    true
  );
  assert.equal(
    createAccountSchema.safeParse({ ...account, password: '1234567' }).success,
    false
  );
});

test('account update accepts an omitted password and enforces the same password policy', () => {
  assert.equal(updateAccountSchema.safeParse(account).success, true);
  assert.equal(updateAccountSchema.safeParse({ ...account, password: '' }).success, false);
  assert.equal(
    updateAccountSchema.safeParse({ ...account, password: '1234567' }).success,
    false
  );
  assert.equal(
    updateAccountSchema.safeParse({ ...account, password: '12345678' }).success,
    true
  );
  assert.equal(
    updateAccountSchema.safeParse({ ...account, password: 'é'.repeat(37) }).success,
    false
  );
});

test('account password retains the 72-byte limit, including multi-byte characters', () => {
  assert.equal(
    createAccountSchema.safeParse({ ...account, password: 'x'.repeat(72) }).success,
    true
  );
  assert.equal(
    createAccountSchema.safeParse({ ...account, password: 'x'.repeat(73) }).success,
    false
  );
  assert.equal(
    createAccountSchema.safeParse({ ...account, password: 'é'.repeat(36) }).success,
    true
  );
  assert.equal(
    createAccountSchema.safeParse({ ...account, password: 'é'.repeat(37) }).success,
    false
  );
});
