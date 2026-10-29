import assert from 'node:assert/strict';
import test from 'node:test';

import { assessTransactionRollback } from '../src/features/imports/imports.rollbackPolicy.js';
import { readSource } from './helpers/readSource.js';

const row = {
  id: 'row1',
  import_batch_id: 'batch',
  transaction_id: 'tx',
  decision: 'insert',
  rollback_state: 'pending',
};
const record = {
  id: 'tx',
  report_id: 'report',
  origin_import_batch_id: 'batch',
  version: 1,
  current_fingerprint: 'sha',
  deleted_at: null,
};
const revision = { id: 'rev', version: 1, action: 'create', new_fingerprint: 'sha' };

test('unchanged imported transaction may only be soft-deleted', () => {
  assert.deepEqual(assessTransactionRollback(row, record, revision), {
    state: 'safe',
    operation: 'soft_delete',
  });
});
test('edits after import block rollback', () => {
  assert.equal(
    assessTransactionRollback(row, { ...record, version: 2 }, revision).state,
    'blocked'
  );
  assert.equal(
    assessTransactionRollback(row, { ...record, current_fingerprint: 'modified' }, revision)
      .state,
    'blocked'
  );
});
test('a previously deleted transaction is not automatically rewritten', () => {
  assert.equal(
    assessTransactionRollback(row, { ...record, deleted_at: new Date() }, revision).state,
    'blocked'
  );
});
test('foreign batch origin and wrong revision type are blocked', () => {
  assert.equal(
    assessTransactionRollback(row, { ...record, origin_import_batch_id: 'other' }, revision)
      .state,
    'blocked'
  );
  assert.equal(
    assessTransactionRollback(row, record, { ...revision, action: 'update' }).state,
    'blocked'
  );
});
test('overwrite needs original snapshot, same identity, and unchanged version', () => {
  const overwrite = { ...row, decision: 'overwrite' };
  const from = { id: 'tx', report_id: 'report', description: 'old' };
  assert.deepEqual(
    assessTransactionRollback(overwrite, record, {
      ...revision,
      action: 'overwrite',
      before_data: from,
    }),
    { state: 'safe', operation: 'restore_previous' }
  );
  assert.equal(
    assessTransactionRollback(overwrite, record, { ...revision, action: 'overwrite' })
      .state,
    'blocked'
  );
  assert.equal(
    assessTransactionRollback(overwrite, record, {
      ...revision,
      action: 'overwrite',
      before_data: { ...from, report_id: 'other' },
    }).state,
    'blocked'
  );
});
test('skipped and already reverted rows cannot be compensated again', () => {
  assert.equal(
    assessTransactionRollback({ ...row, decision: 'skip' }, record, revision).state,
    'not_applicable'
  );
  assert.equal(
    assessTransactionRollback({ ...row, rollback_state: 'reverted' }, record, revision)
      .state,
    'reverted'
  );
});
test('routes protect trash and rollback with granular permission', async () => {
  const explorer = await readSource(
    new URL('../src/features/explorer/explorer.routes.js', import.meta.url),
    'utf8'
  );
  const imports = await readSource(
    new URL('../src/features/imports/imports.routes.js', import.meta.url),
    'utf8'
  );
  assert.match(explorer, /authorize\("transactions\.delete"\)/);
  assert.match(explorer, /authorize\("transactions\.restore"\)/);
  assert.match(imports, /authorize\("imports\.rollback"\)/);
});
test('all deletion and rollback writes append revisions and never hard-delete rows', async () => {
  const trash = await readSource(
    new URL('../src/features/explorer/transactionTrash.service.js', import.meta.url),
    'utf8'
  );
  const rollback = await readSource(
    new URL('../src/features/imports/imports.rollback.js', import.meta.url),
    'utf8'
  );
  assert.match(trash, /db\.transaction_revisions\.create/);
  assert.match(rollback, /db\.transaction_revisions\.create/);
  assert.match(rollback, /db\.master_revisions\.create/);
  assert.doesNotMatch(trash + rollback, /\.destroy\s*\(/);
  assert.match(rollback, /rollback_revision !== input\.expected_rollback_revision/);
});
