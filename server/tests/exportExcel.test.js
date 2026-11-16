import assert from 'node:assert/strict';
import test from 'node:test';

import {
  collectExportRows,
  EXPORT_MAX_ROWS,
  exportTransactionRow,
  moneyCell,
  safeExcelText,
} from '../src/features/export/exportFormat.js';
import { readSource } from './helpers/readSource.js';

const example = {
  id: 'a',
  transaction_date: '2026-04-03',
  period: 'I',
  record_type: 'transaction',
  pic_name: 'Ririn',
  department: { name: 'Sales' },
  account: { code: '6100-5001', name: 'Contoh Akun' },
  description: 'Biaya Operasional',
  reference_no: 'RF001',
  debit: '100.00',
  credit: '0.00',
  reported_balance: '24500000.00',
  report: { id: 'report', year: 2026, month: 4 },
  version: 2,
};

test('export keeps stable ID, version, period and Excel saldo snapshot', () => {
  const cells = exportTransactionRow(example);
  assert.equal(cells.length, 19);
  assert.equal(cells[9], 24500000);
  assert.equal(cells[10], 'I');
  assert.equal(cells[11], '');
  assert.equal(cells[12], '');
  assert.equal(cells[13], 'a');
  assert.equal(cells[14], 2);
  assert.equal(cells[16], 2026);
});

test('export preserves DECIMAL that exceeds Excel precision as text', () => {
  assert.equal(moneyCell('9007199254740993.25'), '9007199254740993.25');
  assert.equal(moneyCell('122000.00'), 122000);
  assert.equal(moneyCell(null), null);
  assert.throws(() => moneyCell('NaN'));
});

test('export disarms formula-looking text without touching ordinary data', () => {
  assert.equal(safeExcelText('=SUM(A1:A3)'), "'=SUM(A1:A3)");
  assert.equal(safeExcelText(' +CMD'), "' +CMD");
  assert.equal(safeExcelText('Sales'), 'Sales');
  assert.equal(safeExcelText(null), '');
});

test('exports all pages and does not drop valid duplicate business content', async () => {
  const calls = [];
  const rows = Array.from({ length: 201 }, (_, i) => ({ ...example, id: String(i) }));
  const result = await collectExportRows(
    { scopeType: 'report' },
    { report_id: 'selected', q: 'Sales' },
    async (_actor, query) => {
      calls.push(query);
      const start = (query.page - 1) * query.limit;
      return {
        data: rows.slice(start, start + query.limit),
        pagination: { total: rows.length },
      };
    }
  );
  assert.equal(result.length, 201);
  assert.deepEqual(
    calls.map((call) => call.page),
    [1, 2, 3]
  );
  assert(calls.every((call) => call.report_id === 'selected' && call.q === 'Sales'));
});

test('large export is rejected instead of truncated', async () => {
  await assert.rejects(
    () =>
      collectExportRows({}, {}, async () => ({ data: [], pagination: { total: EXPORT_MAX_ROWS + 1 } })),
    (err) => err.status === 422
  );
});

test('changing data across export pages causes 409 conflict', async () => {
  await assert.rejects(
    () =>
      collectExportRows({}, {}, async (_actor, query) => ({
        data:
          query.page === 1
            ? Array.from({ length: 100 }, (_, i) => ({ id: String(i) }))
            : [{ id: '0' }],
        pagination: { total: 101 },
      })),
    (err) => err.status === 409
  );
});

test('export endpoint and share permission use existing scope enforcement', async () => {
  const route = await readSource(
    new URL('../src/features/explorer/explorer.routes.js', import.meta.url),
    'utf8'
  );
  const service = await readSource(
    new URL('../src/features/export/explorerExport.service.js', import.meta.url),
    'utf8'
  );
  const explorerService = await readSource(
    new URL('../src/features/explorer/explorer.service.js', import.meta.url),
    'utf8'
  );
  const shareValidation = await readSource(
    new URL('../src/features/shares/shares.validation.js', import.meta.url),
    'utf8'
  );
  assert.match(route, /get\("\/explorer\/export", authorize\("explorer\.export"\)/);
  assert.match(route, /use\(authenticate, authorize\("explorer\.view"\)\)/);
  assert.match(service, /collectExportRows\(actor, filters, getTransactions\)/);
  assert.match(explorerService, /buildTransactionWhere\(actor, filters\)/);
  assert.match(shareValidation, /"explorer\.export"/);
  assert.match(service, /event_type: "explorer\.export"/);
});
