import assert from 'node:assert/strict';
import test from 'node:test';

import { db, sequelize } from '../src/config/database.js';
import { findTransactions } from '../src/features/explorer/explorer.repository.js';

test('stored sequence orders same-day records independently of UUID and clock', async () => {
  const { compareTransactionOrder } = await import('../src/features/explorer/transactionOrder.js');
  const shared = { transaction_date: '2026-04-03', created_at: new Date('2026-04-30') };
  const rows = [
    { ...shared, id: 'a', ledger_sequence: '12' },
    { ...shared, id: 'z', ledger_sequence: '11' },
  ];
  assert.deepEqual(rows.sort(compareTransactionOrder).map((row) => row.id), ['z', 'a']);
});

test('date sorting uses original Excel rows before UUID and does so before pagination', async (t) => {
  let options;
  t.mock.method(db.transactions, 'findAndCountAll', async (input) => {
    options = input;
    return { count: 0, rows: [] };
  });
  await findTransactions({}, 2, 20, 'transaction_date', 'asc');
  const sql = sequelize.dialect.queryGenerator.selectQuery(
    'transactions',
    {
      attributes: ['id'],
      where: options.where,
      order: options.order,
      limit: options.limit,
      offset: options.offset,
    },
    db.transactions
  );
  assert.match(sql, /ORDER BY[\s\S]*ledger_sequence[\s\S]*LIMIT 20, 20/);
});

test('the balance comparator preserves Excel ties and reverses precisely for descending dates', async () => {
  const { compareTransactionOrder } =
    await import('../src/features/explorer/transactionOrder.js');
  const shared = {
    transaction_date: '2026-04-03',
    source_order_time: new Date('2026-04-30T00:00:00Z'),
    origin_import_batch_id: 'batch',
    created_at: new Date('2026-04-30T00:00:00Z'),
  };
  const rows = [
    { ...shared, id: 'a', source_row_number: 5 },
    { ...shared, id: 'z', source_row_number: 4 },
  ];
  assert.deepEqual(
    [...rows].sort(compareTransactionOrder).map((row) => row.id),
    ['z', 'a']
  );
  assert.deepEqual(
    [...rows].sort((a, b) => -compareTransactionOrder(a, b)).map((row) => row.id),
    ['a', 'z']
  );
  const fallback = { ...shared, id: 'no-source', source_row_number: null };
  assert.equal([...rows, fallback].sort(compareTransactionOrder)[2].id, 'no-source');
  const otherBatch = {
    ...shared,
    id: 'other',
    origin_import_batch_id: 'later',
    source_row_number: 1,
  };
  assert.equal([...rows, otherBatch].sort(compareTransactionOrder)[2].id, 'other');
});

test('source date mismatch is based on original row order and is unknown without provenance', async () => {
  const { getSourceDateOrderMismatches } =
    await import('../src/features/explorer/transactionOrder.js');
  const rows = [
    {
      id: 'later',
      origin_import_batch_id: 'batch',
      source_row_number: 4,
      transaction_date: '2026-04-05',
    },
    {
      id: 'earlier',
      origin_import_batch_id: 'batch',
      source_row_number: 5,
      transaction_date: '2026-04-03',
    },
    {
      id: 'manual',
      origin_import_batch_id: null,
      source_row_number: null,
      transaction_date: '2026-04-01',
    },
  ];
  const result = getSourceDateOrderMismatches(rows);
  assert.equal(result.get('later'), true);
  assert.equal(result.get('earlier'), true);
  assert.equal(result.get('manual'), null);
});
