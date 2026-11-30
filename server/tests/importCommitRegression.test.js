import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

import { db, sequelize } from '../src/config/database.js';
import { commitOfficialImport } from '../src/features/imports/imports.commit.js';
import { transactionFingerprint } from '../src/features/imports/imports.fingerprint.js';
import { commitImportSchema } from '../src/features/imports/imports.validation.js';

function fixture(t) {
  const transaction = { LOCK: { UPDATE: 'UPDATE', SHARE: 'SHARE' } };
  const writes = { transactions: [], revisions: [], masters: [] };
  const actor = {
    accessType: 'user',
    userId: 'owner',
    originScope: null,
    scopeType: 'all',
    permissions: ['imports.create', 'transactions.overwrite'],
    accessSessionId: 'session',
    actorLabel: 'Review',
  };
  const data = {
    transaction_date: '2026-11-10',
    period: 'I',
    record_type: 'transaction',
    pic_name: '',
    department_name: 'Finance',
    department_id: 'department',
    account_code: '1000',
    account_name: 'Cash',
    description: 'Payment',
    reference_no: 'ref',
    depo_cabang: '',
    debit: '100.00',
    credit: '0.00',
    reported_balance: null,
  };
  const row = {
    id: randomUUID(),
    row_number: 2,
    row_type: 'transaction',
    normalized_data: { ...data },
    match_status: 'amount_candidate',
    matched_transaction_id: 'original',
    match_details: { expected_transaction_version: 1 },
    validation_issues: null,
    async update(values, options) {
      assert.equal(options.transaction, transaction);
      Object.assign(this, values);
    },
  };
  const rows = [row];
  const batch = {
    id: randomUUID(),
    asal_kop: 'Pusat',
    report_id: 'report',
    initiated_by_user_id: actor.userId,
    status: 'review',
    review_version: 1,
    created_at: new Date(),
    get total_rows() {
      return rows.length;
    },
    reconciliation_status: 'matched',
    validation_summary: { report_year: 2026, report_month: 11 },
    async update(values, options) {
      assert.equal(options.transaction, transaction);
      Object.assign(this, values);
    },
  };
  const existing = [
    {
      id: 'original',
      record_type: 'transaction',
      asal_kop: 'Pusat',
      period: 'I',
      debit: '200.00',
      credit: '0.00',
      version: 1,
      current_fingerprint: transactionFingerprint({ ...data, debit: '200.00' }, 2026, 11),
      revision_fingerprint: transactionFingerprint(data, 2026, 11, true),
      get() {
        return { ...this };
      },
      async update(values, options) {
        assert.equal(options.transaction, transaction);
        writes.transactions.push({ id: this.id, ...values });
        Object.assign(this, values);
      },
    },
  ];
  t.mock.method(sequelize, 'transaction', async (callback) => callback(transaction));
  t.mock.method(db.import_batches, 'findByPk', async () => batch);
  t.mock.method(db.import_batches, 'findAll', async () => []);
  t.mock.method(db.import_rows, 'findAll', async () => rows);
  t.mock.method(db.kop_origin_masters, 'findOne', async () => ({
    name: 'Pusat',
    is_active: true,
  }));
  t.mock.method(db.reports, 'findOne', async () => ({ id: 'report' }));
  t.mock.method(db.transactions, 'findAll', async () => existing);
  t.mock.method(db.transaction_revisions, 'findAll', async () => []);
  t.mock.method(db.transaction_revisions, 'create', async (values, options) => {
    assert.equal(options.transaction, transaction);
    writes.revisions.push(values);
  });
  t.mock.method(db.transactions, 'create', async (values, options) => {
    assert.equal(options.transaction, transaction);
    writes.transactions.push(values);
    return { ...values, get: () => values };
  });
  for (const [name, values] of Object.entries({
    accounts: [{ id: 'account', code: '1000', name: 'Cash', is_active: true, version: 1 }],
    departments: [{ id: 'department', name: 'Finance', is_active: true, version: 1 }],
    pic_mappings: [],
    depo_cabang_masters: [],
  })) {
    t.mock.method(db[name], 'findAll', async () => values);
    t.mock.method(db[name], 'create', async (payload) => {
      writes.masters.push(payload);
      throw new Error('Unexpected master creation');
    });
  }
  const input = commitImportSchema.parse({
    review_version: 1,
    approved_masters: { accounts: [], departments: [], pics: [], branches: [] },
    row_decisions: [
      { row_id: row.id, decision: 'overwrite', expected_transaction_version: 1 },
    ],
  });
  return { actor, batch, row, rows, existing, input, writes };
}

for (const bulk of [false, true]) {
  test(`overwrite rejects a replacement candidate with the same version (bulk=${bulk})`, async (t) => {
    const state = fixture(t);
    state.existing[0].id = 'replacement';
    if (bulk) {
      state.input.row_decisions = [];
      state.input.bulk_row_decisions = [
        { match_status: 'amount_candidate', decision: 'overwrite' },
      ];
    }
    await assert.rejects(
      commitOfficialImport(state.actor, state.batch.id, state.input),
      (error) =>
        error.status === 409 && error.code === 'IMPORT_TRANSACTION_VERSION_CONFLICT'
    );
    assert.deepEqual(state.writes.transactions, []);
    assert.deepEqual(state.writes.revisions, []);
    assert.equal(state.batch.status, 'review');
  });
}

test('overwrite checks both the reviewed version and the current version', async (t) => {
  const state = fixture(t);
  state.existing[0].version = 2;
  state.input.row_decisions[0].expected_transaction_version = 2;
  await assert.rejects(
    commitOfficialImport(state.actor, state.batch.id, state.input),
    (error) => error.code === 'IMPORT_TRANSACTION_VERSION_CONFLICT'
  );
  assert.deepEqual(state.writes.transactions, []);
});

test('unchanged overwrite target succeeds and records transaction audit', async (t) => {
  const state = fixture(t);
  const result = await commitOfficialImport(state.actor, state.batch.id, state.input);
  assert.equal(result.updated, 1);
  assert.equal(state.writes.transactions[0].id, 'original');
  assert.equal(state.writes.revisions[0].action, 'overwrite');
  assert.equal(state.writes.revisions[0].before_data.debit, '200.00');
  assert.equal(state.row.transaction_id, 'original');
  assert.equal(state.batch.status, 'committed');
});

test('overwrite still requires overwrite permission', async (t) => {
  const state = fixture(t);
  state.actor.permissions = ['imports.create'];
  await assert.rejects(
    commitOfficialImport(state.actor, state.batch.id, state.input),
    (error) => error.status === 403
  );
  assert.deepEqual(state.writes.transactions, []);
});

for (const decision of ['skip', 'reject']) {
  test(`${decision} ignores invalid row data and unneeded master approvals`, async (t) => {
    const state = fixture(t);
    state.row.normalized_data = {
      ...state.row.normalized_data,
      transaction_date: null,
      account_code: 'MISSING',
      department_name: 'New Department',
      pic_name: 'New PIC',
      depo_cabang: 'New Branch',
    };
    state.row.match_status = 'invalid';
    state.row.row_type = 'invalid';
    state.row.validation_issues = ['Tanggal tidak valid', 'Akun MISSING belum terdaftar'];
    state.input.row_decisions = [{ row_id: state.row.id, decision }];
    state.input.approved_masters.departments = ['new department'];
    const validRow = {
      ...state.row,
      id: randomUUID(),
      row_number: 3,
      normalized_data: { ...fixtureData() },
      validation_issues: null,
      match_status: 'new',
      matched_transaction_id: null,
      match_details: null,
    };
    state.rows.push(validRow);
    state.existing.length = 0;
    const result = await commitOfficialImport(state.actor, state.batch.id, state.input);
    assert.equal(result.inserted, 1);
    assert.equal(result[decision === 'skip' ? 'skipped' : 'rejected'], 1);
    assert.equal(state.row.decision, decision);
    assert.equal(state.row.transaction_id, null);
    assert.equal(state.row.rollback_state, 'not_applicable');
    assert.equal(state.row.row_type, 'invalid');
    assert.equal(state.row.decided_by_session_id, state.actor.accessSessionId);
    assert.deepEqual(state.row.validation_issues, [
      'Tanggal tidak valid',
      'Akun MISSING belum terdaftar',
    ]);
    assert.equal(state.writes.transactions.length, 1);
    assert.equal(state.writes.revisions.length, 1);
    assert.deepEqual(state.writes.masters, []);
  });
}

test('bulk skip and per-row reset preserve the intended write decisions', async (t) => {
  const state = fixture(t);
  state.existing.length = 0;
  state.row.match_status = 'new';
  const resetRow = {
    ...state.row,
    id: randomUUID(),
    row_number: 3,
    normalized_data: fixtureData(),
  };
  state.rows.push(resetRow);
  state.input.row_decisions = [];
  state.input.bulk_row_decisions = [{ match_status: 'new', decision: 'skip' }];
  state.input.row_decision_resets = [resetRow.id];
  const result = await commitOfficialImport(state.actor, state.batch.id, state.input);
  assert.equal(result.skipped, 1);
  assert.equal(result.inserted, 1);
  assert.equal(state.row.decision, 'skip');
  assert.equal(resetRow.decision, 'insert');
});

test('automatic duplicate skip does not require an active master', async (t) => {
  const state = fixture(t);
  state.row.match_status = 'exact_duplicate';
  state.input.row_decisions = [];
  t.mock.method(db.accounts, 'findAll', async () => [{ code: '1000', is_active: false }]);
  const result = await commitOfficialImport(state.actor, state.batch.id, state.input);
  assert.equal(result.skipped, 1);
  assert.deepEqual(state.writes.transactions, []);
  assert.deepEqual(state.writes.masters, []);
});

test('a written row still requires permission to create its missing master', async (t) => {
  const state = fixture(t);
  state.existing.length = 0;
  state.row.match_status = 'new';
  state.row.normalized_data.account_code = 'MISSING';
  state.input.row_decisions = [];
  state.input.approved_masters.accounts = ['MISSING'];
  await assert.rejects(
    commitOfficialImport(state.actor, state.batch.id, state.input),
    (error) => error.status === 403
  );
  assert.deepEqual(state.writes.transactions, []);
  assert.deepEqual(state.writes.masters, []);
});

for (const restriction of ['owner', 'origin', 'report']) {
  test(`skip cannot bypass ${restriction} scope`, async (t) => {
    const state = fixture(t);
    state.input.row_decisions = [{ row_id: state.row.id, decision: 'skip' }];
    if (restriction === 'owner') state.actor.userId = 'other-user';
    if (restriction === 'origin') state.actor.originScope = ['Other Origin'];
    if (restriction === 'report') {
      state.actor.scopeType = 'report';
      state.actor.scopeReportId = 'other-report';
    }
    await assert.rejects(
      commitOfficialImport(state.actor, state.batch.id, state.input),
      (error) => error.code === 'IMPORT_NOT_FOUND'
    );
    assert.deepEqual(state.writes.transactions, []);
    assert.deepEqual(state.writes.revisions, []);
  });
}

for (const decision of ['skip', 'reject']) {
  test(`an explicit duplicate insert remains valid after the first row is ${decision}`, async (t) => {
    const state = fixture(t);
    state.existing.length = 0;
    state.row.match_status = 'new';
    state.row.matched_transaction_id = null;
    state.row.match_details = null;
    const duplicate = {
      ...state.row,
      id: randomUUID(),
      row_number: 3,
      normalized_data: { ...state.row.normalized_data },
      match_status: 'exact_duplicate',
      match_details: { source: 'same_file', row_number: state.row.row_number },
    };
    state.rows.push(duplicate);
    state.input.row_decisions = [
      { row_id: state.row.id, decision },
      { row_id: duplicate.id, decision: 'insert_as_new' },
    ];
    const result = await commitOfficialImport(state.actor, state.batch.id, state.input);
    assert.equal(result.inserted, 1);
    assert.equal(result[decision === 'skip' ? 'skipped' : 'rejected'], 1);
    assert.equal(duplicate.decision, 'insert');
    assert.equal(state.writes.transactions.length, 1);
    assert.equal(state.writes.revisions.length, 1);
    assert.equal(duplicate.transaction_id, state.writes.transactions[0].id);
  });

  test(`stale approvals used only by a ${decision} row do not block a valid row`, async (t) => {
    const state = fixture(t);
    state.existing.length = 0;
    const valid = {
      ...state.row,
      id: randomUUID(),
      row_number: 3,
      normalized_data: fixtureData(),
      match_status: 'new',
      matched_transaction_id: null,
      match_details: null,
    };
    state.rows.push(valid);
    state.row.normalized_data = {
      ...state.row.normalized_data,
      account_code: 'NEW',
      account_name: 'New Account',
      department_name: 'New Department',
      pic_name: 'New PIC',
      depo_cabang: 'New Branch',
    };
    state.row.match_status = 'invalid';
    state.input.row_decisions = [{ row_id: state.row.id, decision }];
    state.input.approved_masters = {
      accounts: ['NEW'],
      departments: ['new department'],
      pics: ['new department::new pic'],
      branches: ['new branch'],
    };
    t.mock.method(db.accounts, 'findAll', async () => [
      { id: 'account', code: '1000', name: 'Cash', is_active: true, version: 1 },
      { id: 'new-account', code: 'NEW', name: 'New Account', is_active: true, version: 1 },
    ]);
    t.mock.method(db.departments, 'findAll', async () => [
      { id: 'department', name: 'Finance', is_active: true, version: 1 },
      { id: 'new-department', name: 'New Department', is_active: true, version: 1 },
    ]);
    t.mock.method(db.pic_mappings, 'findAll', async () => [
      {
        id: 'new-pic',
        name: 'New PIC',
        department_id: 'new-department',
        is_active: true,
        version: 1,
      },
    ]);
    t.mock.method(db.depo_cabang_masters, 'findAll', async () => [
      { name: 'New Branch', is_active: true, version: 1 },
    ]);
    const result = await commitOfficialImport(state.actor, state.batch.id, state.input);
    assert.equal(result.inserted, 1);
    assert.equal(result[decision === 'skip' ? 'skipped' : 'rejected'], 1);
    assert.deepEqual(state.writes.masters, []);
    assert.equal(valid.decision, 'insert');
    assert.equal(state.writes.revisions.length, 1);
  });
}

test('a row originally reviewed as new still rejects insert_as_new', async (t) => {
  const state = fixture(t);
  state.existing.length = 0;
  state.row.match_status = 'new';
  state.input.row_decisions = [{ row_id: state.row.id, decision: 'insert_as_new' }];
  await assert.rejects(
    commitOfficialImport(state.actor, state.batch.id, state.input),
    (error) => error.code === 'IMPORT_DECISION_CONFLICT'
  );
  assert.deepEqual(state.writes.transactions, []);
});

test('a master shared with a written row retains stale-approval validation', async (t) => {
  const state = fixture(t);
  state.existing.length = 0;
  const valid = {
    ...state.row,
    id: randomUUID(),
    row_number: 3,
    normalized_data: { ...state.row.normalized_data, description: 'Valid row' },
    match_status: 'new',
    matched_transaction_id: null,
    match_details: null,
  };
  state.rows.push(valid);
  state.input.row_decisions = [{ row_id: state.row.id, decision: 'skip' }];
  state.input.approved_masters.accounts = ['1000'];
  await assert.rejects(
    commitOfficialImport(state.actor, state.batch.id, state.input),
    (error) => error.code === 'IMPORT_MASTER_REVIEW_STALE'
  );
  assert.deepEqual(state.writes.transactions, []);
  assert.deepEqual(state.writes.masters, []);
});

test('a missing master shared with a written row still requires master permission', async (t) => {
  const state = fixture(t);
  state.existing.length = 0;
  state.row.normalized_data.account_code = 'MISSING';
  const valid = {
    ...state.row,
    id: randomUUID(),
    row_number: 3,
    normalized_data: { ...state.row.normalized_data, description: 'Valid row' },
    match_status: 'new',
    matched_transaction_id: null,
    match_details: null,
  };
  state.rows.push(valid);
  state.input.row_decisions = [{ row_id: state.row.id, decision: 'skip' }];
  state.input.approved_masters.accounts = ['MISSING'];
  await assert.rejects(
    commitOfficialImport(state.actor, state.batch.id, state.input),
    (error) => error.status === 403
  );
  assert.deepEqual(state.writes.masters, []);
});

test('an approval unrelated to every row remains invalid even when all rows are skipped', async (t) => {
  const state = fixture(t);
  state.input.row_decisions = [{ row_id: state.row.id, decision: 'skip' }];
  state.input.approved_masters.accounts = ['UNRELATED'];
  await assert.rejects(
    commitOfficialImport(state.actor, state.batch.id, state.input),
    (error) => error.code === 'IMPORT_MASTER_REVIEW_STALE'
  );
  assert.deepEqual(state.writes.masters, []);
});

test('an approved master shared with a skipped row is created once for the written row', async (t) => {
  const state = fixture(t);
  state.existing.length = 0;
  state.actor.permissions.push('masters.manage');
  state.row.normalized_data.account_code = 'MISSING';
  const valid = {
    ...state.row,
    id: randomUUID(),
    row_number: 3,
    normalized_data: { ...state.row.normalized_data, description: 'Valid row' },
    match_status: 'new',
    matched_transaction_id: null,
    match_details: null,
  };
  state.rows.push(valid);
  state.input.row_decisions = [{ row_id: state.row.id, decision: 'skip' }];
  state.input.approved_masters.accounts = ['MISSING'];
  const accounts = [];
  const masterAudits = [];
  let masterTransaction;
  t.mock.method(db.accounts, 'findAll', async () => accounts);
  t.mock.method(db.accounts, 'create', async (payload, options) => {
    accounts.push(payload);
    state.writes.masters.push(payload);
    masterTransaction = options.transaction;
    return payload;
  });
  t.mock.method(db.master_revisions, 'create', async (payload, options) => {
    assert.equal(options.transaction, masterTransaction);
    masterAudits.push(payload);
  });
  const result = await commitOfficialImport(state.actor, state.batch.id, state.input);
  assert.equal(result.inserted, 1);
  assert.equal(result.skipped, 1);
  assert.equal(state.writes.masters.length, 1);
  assert.equal(masterAudits.length, 1);
  assert.equal(masterAudits[0].import_row_id, valid.id);
  assert.equal(
    db.transactions.create.mock.calls[0].arguments[1].transaction,
    masterTransaction
  );
  assert.equal(state.writes.revisions.length, 1);
});

test('explicitly retaining both identical rows still creates two audited transactions', async (t) => {
  const state = fixture(t);
  state.existing.length = 0;
  state.row.match_status = 'new';
  state.row.matched_transaction_id = null;
  state.row.match_details = null;
  const duplicate = {
    ...state.row,
    id: randomUUID(),
    row_number: 3,
    normalized_data: { ...state.row.normalized_data },
    match_status: 'exact_duplicate',
    match_details: { source: 'same_file', row_number: 2 },
  };
  state.rows.push(duplicate);
  state.input.row_decisions = [{ row_id: duplicate.id, decision: 'insert_as_new' }];
  const result = await commitOfficialImport(state.actor, state.batch.id, state.input);
  assert.equal(result.inserted, 2);
  assert.equal(duplicate.decision, 'insert_as_new');
  assert.equal(state.writes.transactions.length, 2);
  assert.equal(state.writes.revisions.length, 2);
});

function fixtureData() {
  return {
    transaction_date: '2026-11-11',
    period: 'I',
    record_type: 'transaction',
    pic_name: '',
    department_name: 'Finance',
    account_code: '1000',
    account_name: 'Cash',
    description: 'Valid row',
    reference_no: '',
    depo_cabang: '',
    debit: '100.00',
    credit: '0.00',
    reported_balance: null,
  };
}
