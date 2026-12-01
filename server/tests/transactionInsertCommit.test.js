import assert from 'node:assert/strict';
import test from 'node:test';

import { createTransactionsSchema, validateTransactionsSchema } from '../src/features/explorer/transactionCreate.validation.js';
import { assertInsertionRows } from '../src/features/explorer/transactionInsertion.service.js';

const insertion = { above_id: '4c771a45-8bd4-4fa0-bcc9-4297a4c5789a', below_id: 'e822e836-d89f-4962-b64a-9caa92360ad4', above_version: 1, below_version: 2, view: { page: 1, sort_by: 'transaction_date', sort_order: 'asc' } };
const blank = { transaction_date: '2026-04-09', period: '', pic_name: '', department_name: '', account_code: '', account_name: '', description: '', reference_no: '', debit: '', credit: '', reported_balance: '', asal_kop: 'Pusat' };

test('both manual schemas accept the same scoped insertion context', () => {
  const input = { report_year: 2026, report_month: 4, rows: [blank], insertion };
  assert.deepEqual(validateTransactionsSchema.parse(input).insertion, createTransactionsSchema.parse({ ...input, decisions: [{ row_number: 1, decision: 'insert' }], approved_masters: { accounts: [], departments: [], pics: [] } }).insertion);
});

test('insertion rows must stay inside the gap and preserve date order', () => {
  const gap = { min_date: '2026-04-09', max_date: '2026-04-11' };
  assert.doesNotThrow(() => assertInsertionRows([{ transaction_date: '2026-04-09', asal_kop: ' PUSAT ' }, { transaction_date: '2026-04-11', asal_kop: 'pusat' }], gap, 'Pusat'));
  for (const rows of [
    [{ transaction_date: '2026-04-08', asal_kop: 'Pusat' }],
    [{ transaction_date: '2026-04-11', asal_kop: 'Pusat' }, { transaction_date: '2026-04-09', asal_kop: 'Pusat' }],
    [{ transaction_date: '2026-04-10', asal_kop: 'Cabang' }],
  ]) assert.throws(() => assertInsertionRows(rows, gap, 'Pusat'));
});
