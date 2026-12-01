import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

import { db } from '../src/config/database.js';
import { compareTransactionOrder } from '../src/features/explorer/transactionOrder.js';
import { transactionOrder } from '../src/features/explorer/transactionOrder.js';
import { allocateAppendPosition } from '../src/features/explorer/transactionPosition.service.js';

test('same-day positions order transactions exactly beyond the safe integer range', () => {
  const rows = [
    { id: 'a', transaction_date: '2026-04-09', ledger_position: '9007199254740994', ledger_sequence: '1' },
    { id: 'b', transaction_date: '2026-04-09', ledger_position: '9007199254740993', ledger_sequence: '2' },
  ];
  assert.deepEqual(rows.sort(compareTransactionOrder).map((row) => row.id), ['b', 'a']);
});

test('append increments the exact position including numbers larger than safe integers', async (t) => {
  let options;
  t.mock.method(db.transactions, 'findOne', async (input) => {
    options = input;
    return { ledger_position: '9007199254740993' };
  });
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  assert.equal(await allocateAppendPosition({ report_id: 'report', asal_kop: ' Pusat ', transaction_date: '2026-04-09' }, transaction), '9007199254740994');
  assert.equal(options.transaction, transaction);
  assert.equal(options.lock, 'UPDATE');
});

test('database ordering uses position and sequence in the same direction as date', () => {
  for (const direction of ['asc', 'desc']) {
    const order = transactionOrder('transaction_date', direction);
    assert.deepEqual(order.map(([column, dir]) => [column.col, dir]), [
      ['transactions.transaction_date', direction.toUpperCase()],
      ['transactions.ledger_position', direction.toUpperCase()],
      ['transactions.ledger_sequence', direction.toUpperCase()],
    ]);
  }
});

test('a completed position migration performs no writes', async () => {
  const migration = createRequire(import.meta.url)('../src/database/migrations/20261130160000-add-ledger-position.cjs');
  const queryInterface = {
    describeTable: async () => ({ ledger_position: { allowNull: false } }),
    showIndex: async () => [{ name: 'idx_transactions_ledger_position' }],
    sequelize: { query: async () => { throw new Error('unexpected write'); } },
  };
  await migration.up(queryInterface, {});
});
