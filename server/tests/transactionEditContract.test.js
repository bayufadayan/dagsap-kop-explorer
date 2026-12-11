import assert from 'node:assert/strict';
import test from 'node:test';

import { transactionFingerprint } from '../src/features/imports/imports.fingerprint.js';
import { readSource } from './helpers/readSource.js';

const routes = await readSource(
  new URL('../src/features/explorer/explorer.routes.js', import.meta.url),
  'utf8'
);
const service = await readSource(
  new URL('../src/features/explorer/transactionEdit.service.js', import.meta.url),
  'utf8'
);
const validation = await readSource(
  new URL('../src/features/explorer/transactionEdit.validation.js', import.meta.url),
  'utf8'
);
const detail = await readSource(
  new URL(
    '../../client/src/features/explorer/components/ExplorerDetailModal.jsx',
    import.meta.url
  ),
  'utf8'
);

test('edit routes require transactions.edit and audit history requires audit.view', () => {
  assert.match(routes, /\.patch\("\/transactions\/:id", authorize\("transactions\.edit"\)/);
  assert.match(
    routes,
    /\.get\("\/transactions\/:id\/revisions", authorize\("audit\.view"\)/
  );
  assert.match(
    routes,
    /explorerRoutes\.use\(authenticate, authorize\("explorer\.view"\)\)/
  );
});

test('edit requires expected version and immutable record identity', () => {
  assert.match(validation, /expected_version: z\.number\(\)\.int\(\)\.positive\(\)/);
  assert.match(validation, /changes: editableFieldsSchema\.partial\(\)/);
  assert.match(service, /record\.version !== input\.expected_version/);
  assert.match(service, /TRANSACTION_VERSION_CONFLICT/);
  assert.match(service, /\["transaction", "opening_balance"\]\.includes\(record\.record_type\)/);
  assert.doesNotMatch(validation, /report_id:/);
  assert.doesNotMatch(validation, /record_type:/);
  assert.match(service, /\.\.\.input\.changes/);
});

test('web edit locks report before transaction and enforces share report scope', () => {
  const reportLock = service.indexOf('db.reports.findByPk(identity.report_id');
  const rowLock = service.indexOf('db.transactions.findByPk(id, { transaction, lock:');
  assert(reportLock > 0 && rowLock > reportLock);
  assert.match(
    service,
    /actor\.scopeType === "report" && identity\.report_id !== actor\.scopeReportId/
  );
  assert.match(service, /record\.deleted_at/);
});

test('edit checks active master and PIC mapping, preserving Excel source balance', () => {
  assert.match(service, /account\?\.is_active \|\| !department\?\.is_active/);
  assert.match(service, /db\.pic_mappings\.findOne/);
  assert.doesNotMatch(service, /reported_balance: input\./);
  assert.match(service, /Keep the Excel-reported balance as an original-source snapshot/);
});

test('audit is atomic, appends previous and current fingerprints with actor and reason', () => {
  assert.match(service, /sequelize\.transaction\(async \(transaction\)/);
  assert.match(service, /db\.transaction_revisions\.create\(/);
  assert.match(service, /action: "update", source: "web"/);
  assert.match(service, /before_data: before, after_data: after/);
  assert.match(service, /previous_fingerprint: before\.current_fingerprint/);
  assert.match(service, /access_session_id: actor\.accessSessionId/);
  assert.match(service, /reason: input\.reason/);
  assert.match(service, /if \(!changed\) return \{ changed: false/);
});

test('fingerprints change on relevant edits and remain independent of Excel balance', () => {
  const sample = {
    transaction_date: '2026-04-10',
    record_type: 'transaction',
    period: 'I',
    pic_name: 'Ririn',
    department_id: 'd1',
    account_code: '6100-1000',
    description: 'Test',
    reference_no: 'Ref',
    debit: '0.00',
    credit: '100.00',
    reported_balance: '300.00',
  };
  const initial = transactionFingerprint(sample, 2026, 4);
  assert.notEqual(
    initial,
    transactionFingerprint({ ...sample, credit: '120.00' }, 2026, 4)
  );
  assert.equal(
    initial,
    transactionFingerprint({ ...sample, reported_balance: '250.00' }, 2026, 4)
  );
  assert.equal(
    transactionFingerprint(sample, 2026, 4, true),
    transactionFingerprint({ ...sample, credit: '120.00' }, 2026, 4, true)
  );
});

test('frontend gates edit and history actions based on actor permissions', () => {
  assert.match(detail, /permissions\?\.includes\("transactions\.edit"\)/);
  assert.match(detail, /permissions\?\.includes\("audit\.view"\)/);
  assert.match(detail, /canEdit && \["transaction", "opening_balance"\]\.includes\(data\.record_type\)/);
});
