import assert from 'node:assert/strict';
import test from 'node:test';

import { db, sequelize } from '../src/config/database.js';
import { getTransactions } from '../src/features/explorer/explorer.service.js';

const actor = { accessType: 'user', permissions: ['explorer.view'], originScope: null };
const filters = { page: 1, limit: 20, sort_by: 'transaction_date', sort_order: 'asc' };

function row(id, values = {}) {
  return {
    id,
    report_id: 'april',
    transaction_date: '2026-04-01',
    asal_kop: 'KOP A',
    record_type: 'transaction',
    debit: '0.00',
    credit: '0.00',
    reported_balance: '999.99',
    created_at: new Date('2026-04-30T08:00:00Z'),
    origin_import_batch_id: null,
    origin_import_batch: null,
    ...values,
  };
}

function opening(id, reportedBalance, values = {}) {
  return row(id, {
    transaction_date: '2026-03-28',
    record_type: 'opening_balance',
    reported_balance: reportedBalance,
    ...values,
  });
}

function mockReads(t, pageRows, history, scopeGaps = []) {
  const snapshot = {};
  t.mock.method(sequelize, 'transaction', async (options, callback) => {
    assert.equal(options.isolationLevel, 'REPEATABLE READ');
    return callback(snapshot);
  });
  t.mock.method(db.reports, 'findAll', async () => [{ id: 'april' }]);
  const pageRead = t.mock.method(db.transactions, 'findAndCountAll', async ({ offset, limit }) => ({
    count: pageRows.length,
    rows: pageRows.slice(offset, offset + limit).map((values) => ({
      ...values,
      toJSON: () => values,
    })),
  }));
  const historyRead = t.mock.method(db.transactions, 'findAll', async ({ attributes }) =>
    attributes.length === 2 ? scopeGaps : history
  );
  return { snapshot, pageRead, historyRead };
}

function scopeSql(model, read, callIndex = 0) {
  const [{ where }] = read.mock.calls[callIndex].arguments;
  return sequelize.dialect.queryGenerator.selectQuery(model.tableName, { where }, model);
}

test('insertion gaps require permission, ascending date and full neighboring history', async (t) => {
  const first = row('first', { ledger_position: '1', ledger_sequence: '1', version: 1, report: { year: 2026, month: 4 } });
  const second = row('second', { ledger_position: '3', ledger_sequence: '3', version: 2, report: { year: 2026, month: 4 } });
  const history = [first, second];
  mockReads(t, [first, second], history);
  const creator = { ...actor, permissions: [...actor.permissions, 'transactions.create'] };
  assert.equal((await getTransactions(creator, filters)).insert_gaps.length, 1);
  assert.deepEqual((await getTransactions(actor, filters)).insert_gaps, []);
  assert.deepEqual((await getTransactions(creator, { ...filters, sort_order: 'desc' })).insert_gaps, []);
  history.splice(1, 0, row('hidden', { ledger_position: '2', ledger_sequence: '2' }));
  assert.deepEqual((await getTransactions(creator, filters)).insert_gaps, []);
});

test('the April balance uses the March opening and original Excel order across imports', async (t) => {
  const firstBatch = { committed_at: new Date('2026-04-25T08:00:00Z') };
  const secondBatch = { committed_at: new Date('2026-04-26T08:00:00Z') };
  const start = opening('start', '100.00', { debit: '100.00' });
  const first = row('z-debit', {
    debit: '10.10', origin_import_batch_id: 'first', origin_import_batch: firstBatch, source_row_number: 4,
  });
  const second = row('a-credit', {
    credit: '3.20', origin_import_batch_id: 'first', origin_import_batch: firstBatch, source_row_number: 5,
  });
  const third = row('next-import', {
    credit: '2.10', origin_import_batch_id: 'second', origin_import_batch: secondBatch,
  });
  const otherOrigin = { asal_kop: 'KOP B', report_id: 'may' };
  const otherStart = opening('other-start', '40.00', otherOrigin);
  const other = row('other', { ...otherOrigin, debit: '5.00' });
  const page = [start, first, second, third, other];
  const { snapshot, pageRead, historyRead } = mockReads(
    t,
    page,
    [other, second, start, third, otherStart, first]
  );

  const result = await getTransactions(actor, filters);
  assert.deepEqual(result.data.map((item) => item.running_balance), [
    '100.00', '110.10', '106.90', '104.80', '45.00',
  ]);
  assert.equal(result.data[1].running_balance_status, 'calculated');
  assert.equal(result.data[1].reported_balance, '999.99');

  const historySql = scopeSql(db.transactions, historyRead);
  assert.match(historySql, /`deleted_at` IS NULL/);
  assert.match(historySql, /IN \('kop a'\) AND `transactions`\.`report_id` = 'april'/);
  assert.match(historySql, /IN \('kop b'\) AND `transactions`\.`report_id` = 'may'/);
  for (const read of [pageRead, historyRead]) {
    assert.equal(read.mock.callCount(), 1);
    assert.equal(read.mock.calls[0].arguments[0].transaction, snapshot);
  }
});

test('backward Excel dates normalize chronologically while filtered balances retain full-period amounts', async (t) => {
  const start = opening('opening', '1000.00');
  const later = row('later', { transaction_date: '2026-04-05', credit: '100.00', origin_import_batch_id: 'batch', source_row_number: 4 });
  const earlier = row('earlier', { transaction_date: '2026-04-03', debit: '200.00', origin_import_batch_id: 'batch', source_row_number: 5 });
  const page = [earlier, later];
  mockReads(t, page, [later, start, earlier]);
  const result = await getTransactions(actor, filters);
  assert.deepEqual(result.data.map((item) => item.running_balance), ['1200.00', '1100.00']);
  assert.deepEqual(result.data.map((item) => item.source_date_order_mismatch), [true, true]);
  page.shift();
  const filtered = await getTransactions(actor, { ...filters, q: 'later' });
  assert.equal(filtered.data[0].running_balance, '1100.00');
  assert.equal(filtered.data[0].source_date_order_mismatch, true);
});

test('balance stays attached to the transaction across filters and pages and refreshes after an edit', async (t) => {
  const start = opening('start', '0.00');
  const first = row('a', { debit: '0.10' });
  const second = row('b', { debit: '0.20' });
  const page = [start, first, second];
  const history = [second, first, start];
  const { pageRead, historyRead } = mockReads(t, page, history);

  const initial = await getTransactions(actor, filters);
  assert.deepEqual(initial.data.map((item) => item.running_balance), ['0.00', '0.10', '0.30']);

  history.reverse();
  page.splice(0, 2);
  const filtered = await getTransactions(actor, {
    ...filters, q: 'terpilih', limit: 1, sort_by: 'description', sort_order: 'desc',
  });
  assert.equal(filtered.data[0].running_balance, '0.30');
  assert.match(scopeSql(db.transactions, pageRead, 1), /terpilih/);
  assert.doesNotMatch(scopeSql(db.transactions, historyRead, 1), /terpilih/);

  page.unshift(first);
  first.debit = '1.00';
  const edited = await getTransactions(actor, { ...filters, page: 2, limit: 1 });
  assert.equal(edited.data[0].id, second.id);
  assert.equal(edited.data[0].running_balance, '1.20');
});

test('unavailable balances distinguish absent, blank, duplicate, and unknown openings', async (t) => {
  const missing = row('missing');
  const blank = row('blank', { asal_kop: 'KOP B' });
  const duplicate = row('duplicate', { asal_kop: 'KOP C' });
  const unknown = row('unknown', { asal_kop: ' ' });
  mockReads(t, [missing, blank, duplicate, unknown], [
    missing,
    blank,
    duplicate,
    opening('blank-opening', null, { asal_kop: blank.asal_kop }),
    opening('opening-a', '0.00', { asal_kop: duplicate.asal_kop }),
    opening('opening-b', '20.00', { asal_kop: duplicate.asal_kop }),
  ]);

  const result = await getTransactions(actor, filters);
  assert.deepEqual(result.data.map((item) => [item.running_balance, item.running_balance_status]), [
    [null, 'missing_opening'],
    [null, 'missing_opening'],
    [null, 'multiple_openings'],
    [null, 'unknown_origin'],
  ]);
});

test('legacy spellings of one Asal KOP share a monthly ledger under the existing origin scope', async (t) => {
  const record = row('legacy', { asal_kop: ' kop a ', debit: '10.00' });
  const { historyRead } = mockReads(t, [record], [opening('opening', '100.00'), record]);

  const result = await getTransactions({ ...actor, originScope: ['KOP A'] }, filters);
  assert.equal(result.data[0].running_balance, '110.00');
  assert.match(scopeSql(db.transactions, historyRead),
    /CAST\(LOWER\(TRIM\(`transactions`\.`asal_kop`\)\) AS BINARY\) IN \('kop a'\) AND `transactions`\.`report_id` = 'april'/);
});

test('shared views return balances only when their scope includes complete monthly groups', async (t) => {
  const record = row('transaction', { credit: '2.00' });
  const { historyRead } = mockReads(t, [record], [opening('opening', '5.00'), record]);
  const share = {
    ...actor, accessType: 'share', scopeType: 'report', scopeReportId: 'april', originScope: ['KOP A'],
  };

  for (const fixed of [{ q: 'visible' }, { date_from: '2026-04-01' }]) {
    const result = await getTransactions({ ...share, sharedView: { view_config: { filters: fixed } } }, filters);
    assert.equal(result.data[0].running_balance, null);
    assert.equal(result.data[0].running_balance_status, 'partial_scope');
  }
  assert.equal(historyRead.mock.callCount(), 0);

  const result = await getTransactions({
    ...share, sharedView: { view_config: { filters: { month: '4', asal_kop: 'KOP A' } } },
  }, filters);
  assert.equal(result.data[0].running_balance, '3.00');
  const historySql = scopeSql(db.transactions, historyRead, historyRead.mock.callCount() - 1);
  assert.match(historySql, /`report_id` IN \('april'\)/);
  assert.match(historySql, /LOWER\(TRIM\(`transactions`\.`asal_kop`\)\)/);
  assert.match(historySql, /`asal_kop` = 'KOP A'/);
});

test('a fixed Asal KOP filter that excludes a legacy spelling suppresses the monthly balance', async (t) => {
  const record = row('transaction', { credit: '2.00' });
  const excluded = { report_id: 'april', asal_kop: ' KOP A ' };
  const { historyRead } = mockReads(t, [record], [opening('opening', '5.00'), record], [excluded]);
  const result = await getTransactions({
    ...actor,
    accessType: 'share',
    sharedView: { view_config: { filters: { asal_kop: 'KOP A' } } },
  }, filters);

  assert.equal(result.data[0].running_balance, null);
  assert.equal(result.data[0].running_balance_status, 'partial_scope');
  assert.equal(result.data[0].source_date_order_mismatch, null);
  const gapRead = historyRead.mock.calls[0].arguments[0];
  assert.deepEqual(gapRead.attributes, ['report_id', 'asal_kop']);
  assert.match(scopeSql(db.transactions, historyRead), /`asal_kop` != 'KOP A'/);
});
