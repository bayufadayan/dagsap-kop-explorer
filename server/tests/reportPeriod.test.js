import assert from 'node:assert/strict';
import test from 'node:test';

import { findInsertionGaps } from '../src/features/explorer/transactionInsertion.service.js';
import { parseManualImportRows } from '../src/features/imports/imports.parser.js';

test('manual and imported transactions use the same inclusive 29–28 report period', () => {
  for (const importRange of [false, true]) {
    for (const [date, valid] of [
      ['2026-09-28', false], ['2026-09-29', true],
      ['2026-10-28', true], ['2026-10-29', false],
    ]) {
      const row = { transaction_date: date, period: 'I', description: 'Solar', debit: '0', credit: '100' };
      const [parsed] = parseManualImportRows([row], 2026, 10, 1, importRange);
      assert.equal(parsed.issues.includes('Tanggal di luar rentang laporan'), !valid, `${date}, importRange=${importRange}`);
    }
  }
});

test('insertion between September transactions in October report allows their dates', () => {
  const base = { report_id: 'report', report: { year: 2026, month: 10 }, asal_kop: 'Madiun', record_type: 'transaction', version: 1 };
  const rows = [
    { ...base, id: 'a', transaction_date: '2026-09-29' },
    { ...base, id: 'b', transaction_date: '2026-09-30' },
  ];
  const [gap] = findInsertionGaps(rows, rows);
  assert.equal(gap?.min_date, '2026-09-29');
  assert.equal(gap?.max_date, '2026-09-30');
});

test('January report begins on 29 December of the previous year', () => {
  for (const [date, valid] of [['2025-12-28', false], ['2025-12-29', true], ['2026-01-28', true], ['2026-01-29', false]]) {
    const [parsed] = parseManualImportRows([{ transaction_date: date, period: 'I', description: 'Solar', debit: '0', credit: '100' }], 2026, 1, 1);
    assert.equal(parsed.issues.includes('Tanggal di luar rentang laporan'), !valid, date);
  }
});

test('opening balance may use the day immediately before the report period', () => {
  const [row] = parseManualImportRows([{ transaction_date: '2026-09-28', period: '', description: 'Saldo awal', account_code: '0', debit: '0', credit: '0', reported_balance: '1000' }], 2026, 10, 1, true);
  assert.equal(row.record_type, 'opening_balance');
  assert.equal(row.issues.includes('Tanggal di luar rentang laporan'), false);
});
