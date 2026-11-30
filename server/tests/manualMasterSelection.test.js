import assert from 'node:assert/strict';
import test from 'node:test';

import { db, sequelize } from '../src/config/database.js';
import {
  createTransactions,
  validateManualTransactions,
} from '../src/features/explorer/transactionCreate.service.js';
import { createTransactionsSchema } from '../src/features/explorer/transactionCreate.validation.js';

function fixture(t, branches = []) {
  t.mock.method(db.kop_origin_masters, 'findOne', async () => ({
    name: 'Pusat',
    is_active: true,
  }));
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  const revisions = [];
  const actor = {
    originScope: null,
    scopeType: 'all',
    permissions: ['masters.manage'],
    actorLabel: 'QA',
    accessSessionId: null,
  };
  const input = createTransactionsSchema.parse({
    report_year: 2026,
    report_month: 11,
    rows: [
      {
        transaction_date: '2026-11-13',
        period: 'November',
        department_name: 'Keuangan',
        account_code: '1000',
        account_name: 'Kas',
        pic_name: '',
        description: 'Uji transaksi',
        reference_no: '',
        debit: '100',
        credit: '0',
        reported_balance: '',
        depo_cabang: 'Cabang Baru',
        asal_kop: 'Pusat',
      },
    ],
    approved_masters: { accounts: [], departments: [], pics: [], branches: [] },
    decisions: [{ row_number: 1, decision: 'insert' }],
  });
  t.mock.method(db.reports, 'findOne', async () => ({ id: 'report' }));
  t.mock.method(db.accounts, 'findAll', async () => [
    { id: 'account', code: '1000', name: 'Kas', is_active: true },
  ]);
  t.mock.method(db.departments, 'findAll', async () => [
    { id: 'department', name: 'Keuangan', normalized_name: 'keuangan', is_active: true },
  ]);
  t.mock.method(db.pic_mappings, 'findAll', async () => []);
  t.mock.method(db.depo_cabang_masters, 'findAll', async () => branches);
  t.mock.method(db.transactions, 'findAll', async () => []);
  t.mock.method(sequelize, 'transaction', async (callback) => callback(transaction));
  t.mock.method(db.depo_cabang_masters, 'create', async (payload, options) => {
    assert.equal(options.transaction, transaction);
    branches.push(payload);
    return payload;
  });
  t.mock.method(db.master_revisions, 'create', async (payload, options) => {
    assert.equal(options.transaction, transaction);
    revisions.push(payload);
  });
  t.mock.method(db.transactions, 'create', async (payload, options) => {
    assert.equal(options.transaction, transaction);
    return { ...payload, get: () => payload };
  });
  t.mock.method(db.transaction_revisions, 'create', async (_, options) =>
    assert.equal(options.transaction, transaction)
  );
  return { actor, input, branches, revisions };
}

test('validation proposes a new branch without writing it', async (t) => {
  const { actor, input, branches } = fixture(t);
  const review = await validateManualTransactions(actor, input);
  assert.equal(branches.length, 0);
  assert.equal(review.master_proposals.branches[0].key, 'cabang baru');
  assert.deepEqual(review.rows[0].master_refs.branches, ['cabang baru']);
});

test('manual entry preserves internal spaces in the origin access identity', async (t) => {
  const { actor, input } = fixture(t);
  input.rows[0].asal_kop = 'Unit  A';
  actor.originScope = ['Unit  A'];
  t.mock.method(db.kop_origin_masters, 'findOne', async ({ where }) => {
    assert.equal(where.normalized_name, 'unit  a');
    return { name: 'Unit  A', is_active: true };
  });
  const review = await validateManualTransactions(actor, input);
  assert.notEqual(review.rows[0].status, 'invalid');
});

test('branch creation requires approval and master permission', async (t) => {
  const { actor, input, branches } = fixture(t);
  await assert.rejects(
    createTransactions(actor, input),
    (error) => error.code === 'MANUAL_MASTER_APPROVAL_REQUIRED'
  );
  input.approved_masters.branches = ['cabang baru'];
  await assert.rejects(
    createTransactions({ ...actor, permissions: [] }, input),
    (error) => error.status === 403 || error.statusCode === 403
  );
  assert.equal(branches.length, 0);
});

test('approved branch and its audit record use the transaction used for the financial row', async (t) => {
  const { actor, input, branches, revisions } = fixture(t);
  input.approved_masters.branches = ['cabang baru'];
  const result = await createTransactions(actor, input);
  assert.equal(result.inserted, 1);
  assert.deepEqual(result.inserted_transaction_ids, [db.transactions.create.mock.calls[0].arguments[0].id]);
  assert.equal(result.masters_created.branches, 1);
  assert.equal(branches[0].name, 'Cabang Baru');
  assert.equal(revisions[0].entity_type, 'depo_cabang');
});

test('skipping a row creates no master', async (t) => {
  const { actor, input, branches } = fixture(t);
  input.decisions[0].decision = 'skip';
  const result = await createTransactions(actor, input);
  assert.equal(result.skipped, 1);
  assert.deepEqual(result.inserted_transaction_ids, []);
  assert.equal(branches.length, 0);
});

test('inserted IDs follow input order and exclude skipped rows', async (t) => {
  const { actor, input } = fixture(t, [
    { name: 'Cabang Baru', aliases: [], is_active: true },
  ]);
  input.rows = ['Pertama', 'Dilewati', 'Ketiga'].map((description) => ({
    ...input.rows[0], description,
  }));
  input.decisions = [
    { row_number: 1, decision: 'insert' },
    { row_number: 2, decision: 'skip' },
    { row_number: 3, decision: 'insert' },
  ];
  const result = await createTransactions(actor, input);
  const created = db.transactions.create.mock.calls.map((call) => call.arguments[0]);
  assert.deepEqual(created.map((row) => row.description), ['Pertama', 'Ketiga']);
  assert.deepEqual(result.inserted_transaction_ids, created.map((row) => row.id));
});

test('stale approvals and concurrent duplicate masters require a new review', async (t) => {
  const { actor, input, branches } = fixture(t);
  input.approved_masters.branches = ['nama lama'];
  await assert.rejects(
    createTransactions(actor, input),
    (error) => error.code === 'MANUAL_MASTER_REVIEW_STALE'
  );
  assert.equal(branches.length, 0);
  input.approved_masters.branches = ['cabang baru'];
  t.mock.method(db.depo_cabang_masters, 'create', async () => {
    const error = new Error('duplicate');
    error.name = 'SequelizeUniqueConstraintError';
    throw error;
  });
  await assert.rejects(
    createTransactions(actor, input),
    (error) => error.code === 'MANUAL_MASTER_CONFLICT'
  );
  assert.equal(db.transactions.create.mock.callCount(), 0);
});

test('existing aliases resolve and inactive branches cannot be used', async (t) => {
  const { actor, input } = fixture(t, [
    { name: 'Cabang Utama', aliases: ['Cabang Baru'], is_active: true },
  ]);
  let review = await validateManualTransactions(actor, input);
  assert.deepEqual(review.master_proposals.branches, []);
  t.mock.method(db.depo_cabang_masters, 'findAll', async () => [
    { name: 'Cabang Baru', aliases: [], is_active: false },
  ]);
  review = await validateManualTransactions(actor, input);
  assert.equal(review.rows[0].status, 'invalid');
  assert.match(review.rows[0].field_errors.depo_cabang, /nonaktif/);
});
