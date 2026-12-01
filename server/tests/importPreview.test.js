import assert from 'node:assert/strict';
import test from 'node:test';

import { Op } from 'sequelize';

import { db } from '../src/config/database.js';
import { previewImportCommit } from '../src/features/imports/imports.preview.js';
import { getImportDraftRows } from '../src/features/imports/imports.service.js';
import { fixture } from './helpers/importCommitFixture.js';

test('preview allows a new PIC without master permission or approval', async (t) => {
  const state = fixture(t);
  state.actor.permissions = ['imports.create'];
  state.row.normalized_data.pic_name = 'PIC Baru';
  state.row.match_status = 'new';
  state.row.matched_transaction_id = null;
  state.existing.length = 0;
  state.input.row_decisions = [];
  const result = await previewImportCommit(state.actor, state.batch.id, state.input);
  assert.equal(result.ready, true);
  assert.equal(result.missing.pics[0].name, 'PIC Baru');
  assert.deepEqual(state.writes.masters, []);
});

test('preview blocks PIC names that exceed storage after unicode normalization', async (t) => {
  const state = fixture(t);
  state.row.normalized_data.pic_name = 'ﬃ'.repeat(51);
  state.row.match_status = 'new';
  state.existing.length = 0;
  state.input.row_decisions = [];
  const result = await previewImportCommit(state.actor, state.batch.id, state.input);
  assert.equal(result.ready, false);
  assert(result.blockers.some((item) => /PIC.*150/.test(item.message)));
});

test('preview includes all pages, bulk decisions, row overrides, and automatic resets without writes', async (t) => {
  const state = fixture(t);
  const base = state.row;
  state.rows.splice(
    0,
    1,
    ...Array.from({ length: 205 }, (_, index) => ({
      ...base,
      id: `row-${index}`,
      row_number: index + 2,
      match_status: 'ambiguous',
    }))
  );
  state.rows[204].normalized_data = {
    ...base.normalized_data,
    period: 'II',
    credit: '99.00',
  };
  state.input.row_decisions = [{ row_id: 'row-101', decision: 'insert_as_new' }];
  state.input.bulk_row_decisions = [{ match_status: 'ambiguous', decision: 'skip' }];
  state.input.row_decision_resets = ['row-204'];
  const result = await previewImportCommit(state.actor, state.batch.id, state.input);
  assert.deepEqual(result.totals, {
    inserted: 1,
    updated: 0,
    skipped: 203,
    rejected: 0,
    pending: 1,
  });
  assert.equal(result.blockers[0].row_id, 'row-204');
  assert.equal(result.blockers[0].page, 3);
  assert.equal(result.ready, false);
  assert.deepEqual(state.writes, { transactions: [], revisions: [], masters: [] });
});

test('skipped and rejected rows require neither missing nor inactive masters', async (t) => {
  const state = fixture(t);
  state.row.normalized_data.account_code = 'missing';
  state.row.normalized_data.depo_cabang = 'Closed';
  t.mock.method(db.depo_cabang_masters, 'findAll', async () => [
    { name: 'Closed', is_active: false },
  ]);
  for (const decision of ['skip', 'reject']) {
    state.input.row_decisions = [{ row_id: state.row.id, decision }];
    const result = await previewImportCommit(state.actor, state.batch.id, state.input);
    assert.equal(result.ready, true);
    assert.deepEqual(result.missing.accounts, []);
    assert.deepEqual(result.missing.inactive, []);
  }
});

test('a retained row still requires a master shared with skipped rows', async (t) => {
  const state = fixture(t);
  state.row.normalized_data.account_code = 'missing';
  state.rows.push({ ...state.row, id: 'other', row_number: 3 });
  state.input.row_decisions = [
    { row_id: state.row.id, decision: 'skip' },
    { row_id: 'other', decision: 'insert_as_new' },
  ];
  const result = await previewImportCommit(state.actor, state.batch.id, state.input);
  assert.equal(result.missing.accounts.length, 1);
  assert.match(result.blockers[0].message, /Setujui master/);
  assert.equal(result.blockers[0].row_id, 'other');
});

test('preview blocks overwrite if the candidate or reviewed version changed', async (t) => {
  const state = fixture(t);
  let result = await previewImportCommit(state.actor, state.batch.id, state.input);
  assert.equal(result.totals.updated, 1);
  assert.equal(result.ready, true);
  state.existing[0].version = 2;
  result = await previewImportCommit(state.actor, state.batch.id, state.input);
  assert.match(result.blockers[0].message, /versi transaksi berubah/);
  state.existing[0].version = 1;
  state.existing[0].id = 'replacement';
  result = await previewImportCommit(state.actor, state.batch.id, state.input);
  assert.match(result.blockers[0].message, /Kandidat/);
});

test('checklist reflects reconciliation reason, acknowledgement, and override permission', async (t) => {
  const state = fixture(t);
  state.batch.reconciliation_status = 'unverifiable';
  let result = await previewImportCommit(state.actor, state.batch.id, state.input);
  assert.ok(result.blockers.some((item) => item.target === 'kop-review-reason'));
  assert.ok(result.blockers.some((item) => item.target === 'kop-review-acknowledged'));
  state.input.override_reason = 'Checked Excel';
  state.input.acknowledge_unverifiable = true;
  result = await previewImportCommit(state.actor, state.batch.id, state.input);
  assert.equal(result.ready, true);
  state.batch.reconciliation_status = 'mismatch';
  result = await previewImportCommit(state.actor, state.batch.id, state.input);
  assert.ok(result.blockers.some((item) => item.target === 'reconciliation'));
});

test('preview denies foreign owners, origin scopes, and stale review versions', async (t) => {
  const state = fixture(t);
  await assert.rejects(
    previewImportCommit({ ...state.actor, userId: 'another' }, state.batch.id, state.input),
    { code: 'IMPORT_NOT_FOUND' }
  );
  await assert.rejects(
    previewImportCommit(
      { ...state.actor, originScope: ['Other'] },
      state.batch.id,
      state.input
    ),
    { code: 'IMPORT_NOT_FOUND' }
  );
  await assert.rejects(
    previewImportCommit(state.actor, state.batch.id, { ...state.input, review_version: 2 }),
    { code: 'IMPORT_REVIEW_VERSION_CONFLICT' }
  );
});

test('row comparison is scoped and only returns the reviewed candidate version', async (t) => {
  const state = fixture(t);
  t.mock.method(db.import_rows, 'findAndCountAll', async () => ({
    rows: state.rows,
    count: state.rows.length,
  }));
  t.mock.method(db.transactions, 'findAll', async ({ where }) => {
    assert.equal(where.report_id, 'report');
    assert.equal(where.asal_kop, 'Pusat');
    assert.equal(where.deleted_at, null);
    assert.deepEqual(where.id[Op.in], ['original']);
    assert.ok(where[Op.and]);
    return state.existing;
  });
  let result = await getImportDraftRows(state.actor, state.batch.id, 1, 100);
  assert.equal(result.rows[0].comparison.id, 'original');
  state.existing[0].version = 2;
  result = await getImportDraftRows(state.actor, state.batch.id, 1, 100);
  assert.equal(result.rows[0].comparison, null);
});
