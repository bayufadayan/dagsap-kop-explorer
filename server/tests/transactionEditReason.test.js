import assert from 'node:assert/strict';
import test from 'node:test';

import { editTransactionSchema } from '../src/features/explorer/transactionEdit.validation.js';

test('edit reason requires five non-whitespace characters', () => {
  const input = { expected_version: 1, changes: { period: 'I' } };
  for (const reason of ['', '     ', 'abcd', ' a b c d ']) {
    assert.equal(editTransactionSchema.safeParse({ ...input, reason }).success, false, reason);
  }
  assert.equal(editTransactionSchema.parse({ ...input, reason: '  salah  ' }).reason, 'salah');
  assert.equal(editTransactionSchema.safeParse({ ...input, reason: 's a l a h' }).success, true);
});
