import assert from 'node:assert/strict';
import test from 'node:test';

import {
  defaultRowDecision,
  masterApprovalKey,
  validateRowDecision,
} from '../src/features/imports/imports.commitPolicy.js';
import { readSource } from './helpers/readSource.js';

const folder = new URL('../src/features/imports/', import.meta.url);
const textOf = async (name) => readSource(new URL(name, folder), 'utf8');

test('default import decisions never silently overwrite or insert ambiguous matches', () => {
  assert.equal(defaultRowDecision('new'), 'insert');
  assert.equal(defaultRowDecision('exact_duplicate'), 'skip');
  assert.equal(defaultRowDecision('historical_match'), 'skip');
  assert.equal(defaultRowDecision('period_candidate'), 'keep_database');
  assert.equal(defaultRowDecision('amount_candidate'), 'keep_database');
  assert.equal(defaultRowDecision('ambiguous'), 'pending');
  assert.equal(defaultRowDecision('invalid'), 'pending');
});

test('master keys distinguish PIC by department', () => {
  assert.equal(masterApprovalKey('account', { account_code: ' 6100-5001 ' }), '6100-5001');
  assert.notEqual(
    masterApprovalKey('pic_mapping', { department_name: 'Sales', pic_name: 'Ririn' }),
    masterApprovalKey('pic_mapping', { department_name: 'Marketing', pic_name: 'Ririn' })
  );
});

test('overwrite forbidden on duplicate, ambiguous, and new rows', () => {
  for (const status of [
    'new',
    'exact_duplicate',
    'historical_match',
    'ambiguous',
    'invalid',
  ]) {
    assert.throws(() =>
      validateRowDecision(status, 'overwrite', { matched_transaction_id: 'id' })
    );
  }
  assert.doesNotThrow(() =>
    validateRowDecision('period_candidate', 'overwrite', { matched_transaction_id: 'id' })
  );
  assert.throws(() => validateRowDecision('new', 'insert_as_new', {}));
  assert.throws(() => validateRowDecision('ambiguous', 'insert', {}));
  assert.throws(() => validateRowDecision('new', 'keep_database', {}));
});

test('review and commit HTTP routes require import permission', async () => {
  const src = await textOf('imports.routes.js');
  assert.match(src, /get\("\/:id\/review", authorize\("imports.create"\)/);
  assert.match(src, /post\("\/:id\/commit", authorize\("imports.create"\)/);
  assert.match(src, /commitImportSchema\.parse\(req\.body\)/);
});

test('commit uses SQL transaction, revision logs, row locks, version and reconciliation guards', async () => {
  const src = await textOf('imports.commit.js');
  for (const pattern of [
    /sequelize\.transaction\(/,
    /LOCK\.UPDATE/,
    /batch\.status !== "review"/,
    /review_version !== input\.review_version/,
    /SEVEN_DAYS_MS/,
    /hasDiscrepancy/,
    /imports\.validation\.override/,
    /transactions\.overwrite/,
    /IMPORT_TRANSACTION_VERSION_CONFLICT/,
    /IMPORT_OPENING_BALANCE_EXISTS/,
    /db\.master_revisions\.create/,
    /db\.transaction_revisions\.create/,
    /status: "committed"/,
    /masterApprovalKey/,
    /matchImportCommitRow\(/,
  ])
    assert.match(src, pattern);
});

test('share-link batches never get global access from history permission', async () => {
  const src = await textOf('imports.service.js');
  assert.match(src, /if \(actor\.accessType === "user"\) \{[\s\S]*?imports\.history\.view/);
  assert.match(
    src,
    /return batch\.initiated_by_share_link_id === actor\.shareLinkId && batch\.access_session_id === actor\.accessSessionId/
  );
});

test('no import row or master mutation operates without a DB transaction', async () => {
  const src = await textOf('imports.commit.js');
  for (const pattern of [
    /db\.transactions\.create\(\{[\s\S]*?\}, \{ transaction \}\)/,
    /await tx\.update\(\{[\s\S]*?\}, \{ transaction \}\)/,
    /db\.pic_mappings\.create\(\{[\s\S]*?\}, \{ transaction \}\)/,
    /await batch\.update\(\{[\s\S]*?\}, \{ transaction \}\)/,
  ])
    assert.match(src, pattern);
});

test('read history and mutating draft use different access guards', async () => {
  const service = await textOf('imports.service.js');
  const commit = await textOf('imports.commit.js');
  assert.match(service, /export function canMutateBatch\(actor, batch\)/);
  assert.match(service, /if \(!batch \|\| !canMutateBatch\(actor, batch\)\)/);
  assert.match(commit, /if \(!batch \|\| !canMutateBatch\(actor, batch\)\)/);
});
