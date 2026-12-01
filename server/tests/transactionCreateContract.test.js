import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createTransactionsSchema,
  validateTransactionsSchema,
} from '../src/features/explorer/transactionCreate.validation.js';
import { parseManualImportRows } from '../src/features/imports/imports.parser.js';
import { validatePrepareFields } from '../src/features/imports/imports.validation.js';
import { readSource } from './helpers/readSource.js';

const routes = await readSource(
  new URL('../src/features/explorer/explorer.routes.js', import.meta.url),
  'utf8'
);
const service = await readSource(
  new URL('../src/features/explorer/transactionCreate.service.js', import.meta.url),
  'utf8'
);
const importService = await readSource(
  new URL('../src/features/imports/imports.service.js', import.meta.url),
  'utf8'
);
const reviewUi = await readSource(
  new URL(
    '../../client/src/features/explorer/components/ExplorerManualEntryReview.jsx',
    import.meta.url
  ),
  'utf8'
);
const manualEntryUi = await readSource(
  new URL(
    '../../client/src/features/explorer/components/ExplorerManualEntry.jsx',
    import.meta.url
  ),
  'utf8'
);

test('manual transaction validation keeps row data for row-by-row server review', () => {
  const row = {
    transaction_date: '',
    period: '',
    pic_name: '',
    department_name: '',
    account_code: '',
    account_name: '',
    description: '',
    reference_no: '',
    debit: 'not-money',
    credit: '',
    reported_balance: '',
  };
  const input = validateTransactionsSchema.parse({
    report_year: 2026,
    report_month: 4,
    rows: [row],
  });
  assert.equal(input.rows[0].debit, 'not-money');
  assert.equal(input.rows[0].credit, '');
  assert.equal(input.rows[0].reported_balance, '');
  assert.throws(() => validateTransactionsSchema.parse({ ...input, extra: true }));
  const commit = createTransactionsSchema.parse({
    ...input,
    approved_masters: { accounts: [], departments: [], pics: [] },
    decisions: [{ row_number: 1, decision: 'skip' }],
  });
  assert.equal(commit.decisions[0].decision, 'skip');
});

test('manual Excel rows use the official parser and retain their source marker', () => {
  const fields = validatePrepareFields({
    report_year: '2026',
    report_month: '4',
    sheet_name: 'KOP',
    asal_kop: 'Depo A',
    header_row: '4',
    column_mapping: JSON.stringify({
      transaction_date: 'A',
      description: 'B',
      debit: 'C',
      credit: 'D',
      period: 'E',
    }),
    manual_rows: JSON.stringify([
      {
        transaction_date: '2026-04-10',
        pic_name: '',
        department_name: 'Sales',
        account_code: '6100-5001',
        account_name: 'ATK',
        description: 'Beli amplop',
        reference_no: '',
        debit: '0',
        credit: '1.000.000',
        reported_balance: '60.000',
        period: 'I',
      },
    ]),
  });
  const [row] = parseManualImportRows(fields.manual_rows, 2026, 4, 10);
  assert.equal(row.row_number, 10);
  assert.equal(row.source, 'manual');
  assert.equal(row.credit, '1000000.00');
  assert.deepEqual(row.issues, []);
  assert.equal(row.reported_balance, '60000.00');
});

test('manual create has separate permission-protected validation and commit routes', () => {
  assert.match(
    routes,
    /\.post\("\/transactions\/manual\/validate", authorize\("transactions\.create"\)/
  );
  assert.match(
    routes,
    /\.post\("\/transactions\/manual\/commit", authorize\("transactions\.create"\)/
  );
  assert.match(service, /export async function validateManualTransactions/);
  assert.match(service, /field_errors\.reported_balance/);
  assert.match(service, /reported_balance: row\.reported_balance/);
  assert.match(manualEntryUi, /\["reported_balance", "Saldo Excel", "money"\]/);
  const validationOnly = service.slice(
    service.indexOf('export async function validateManualTransactions'),
    service.indexOf('function getRowDecisions')
  );
  assert.doesNotMatch(validationOnly, /db\.transactions\.create/);
  assert.match(validationOnly, /sequelize\.transaction\(\{\s*readOnly:\s*true\s*\}/);
});

test('manual review supports inline repair, master creation, and guarded overwrite', () => {
  assert.match(service, /db\.reports\.findOne\([\s\S]*?lock: transaction\.LOCK\.UPDATE/);
  assert.match(service, /classifyImportRow/);
  assert.match(service, /db\.transaction_revisions\.create\(/);
  assert.match(service, /action: "create", source: "web"/);
  assert.match(service, /action: "overwrite", source: "web"/);
  assert.match(service, /validateRowDecision/);
  assert.match(reviewUi, /"Timpa transaksi database"/);
  assert.match(reviewUi, /Kelola master/);
  assert.match(reviewUi, /Akan dibuat saat menyimpan/);
  assert.match(service, /createRequiredManualMasters\(/);
  assert.match(service, /getRequiredManualMasters\(/);
  assert.match(manualEntryUi, /masterProposals=\{selectedMasterProposals\}/);
  assert.match(reviewUi, /Alasan timpa/);
});

test('invalid manual rows can be repaired in place or skipped explicitly', () => {
  assert.match(service, /status === "invalid" \|\| status === "ambiguous" \? "pending"/);
  assert.match(service, /defaultDecision === "keep_database" \? "skip"/);
  assert.match(service, /field_errors: row\.field_errors/);
  assert.match(reviewUi, /Perbaiki baris/);
  assert.match(reviewUi, /Batalkan lewati/);
  assert.match(reviewUi, /\["pending", "Pilih keputusan"\]/);
  assert.match(reviewUi, /disabled=\{busy\}/);
  assert.match(manualEntryUi, /firstInvalidRow/);
  assert.match(manualEntryUi, /reviewBlocker/);
});

test('official import appends validated manual rows to the existing review batch', () => {
  assert.match(importService, /parseManualImportRows/);
  assert.match(importService, /parsed\.rows\.push\(\.\.\.manualRows\)/);
  assert.match(
    importService,
    /rows_summary: \{ \.\.\.summaries, manual: manualRows\.length \}/
  );
});
