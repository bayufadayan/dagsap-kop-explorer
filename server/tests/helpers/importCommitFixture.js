import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { db, sequelize } from '../../src/config/database.js';
import { transactionFingerprint } from '../../src/features/imports/imports.fingerprint.js';
import { commitImportSchema } from '../../src/features/imports/imports.validation.js';

export function fixture(t) {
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
  t.mock.method(db.kasbons, 'findOne', async () => null);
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
