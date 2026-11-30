import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

import { DataTypes } from 'sequelize';

const migration = createRequire(import.meta.url)('../src/database/migrations/20261130150000-add-transaction-ledger-sequence.cjs');

test('resuming a completed migration does not overwrite existing sequence numbers', async () => {
  const calls = [];
  const queryInterface = {
    describeTable: async () => ({ ledger_sequence: { autoIncrement: true } }),
    showIndex: async () => [{ name: 'uq_transactions_ledger_sequence' }],
    addColumn: async () => calls.push('addColumn'),
    addIndex: async () => calls.push('addIndex'),
    sequelize: { query: async () => { calls.push('query'); return [[], {}]; } },
  };
  await migration.up(queryInterface, DataTypes);
  assert.deepEqual(calls, []);
});
