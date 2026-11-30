import assert from 'node:assert/strict';
import test from 'node:test';

import { db, sequelize } from '../src/config/database.js';
import { PERMISSIONS } from '../src/shared/permissions.js';

const actor = {
  accessType: 'user',
  userId: 'owner',
  accessSessionId: 'session',
  actorLabel: 'Bayu',
  originScope: null,
  permissions: ['transactions.reset.period'],
};

test('reset permissions are independent and cannot be assigned to share links', () => {
  for (const mode of ['period', 'origin', 'all']) {
    assert.deepEqual(
      PERMISSIONS.find(([code]) => code === `transactions.reset.${mode}`),
      [
        `transactions.reset.${mode}`,
        `Reset ${mode === 'period' ? 'Transaksi per Bulan' : mode === 'origin' ? 'Transaksi per Asal KOP' : 'Seluruh Transaksi'}`,
        false,
      ]
    );
  }
});

test('reset scope validates modes and rejects permission escalation', async () => {
  const { resetScopeSchema } =
    await import('../src/features/explorer/transactionReset.validation.js');
  const { assertResetScope } =
    await import('../src/features/explorer/transactionReset.service.js');
  assert.equal(resetScopeSchema.safeParse({ mode: 'all', asal_kop: 'A' }).success, false);
  assert.equal(
    resetScopeSchema.safeParse({ mode: 'period', asal_kop: 'A', year: 2026, month: 13 })
      .success,
    false
  );
  assert.throws(() => assertResetScope(actor, { mode: 'all' }), /permission/i);
  assert.throws(
    () =>
      assertResetScope(
        { ...actor, accessType: 'share' },
        { mode: 'period', asal_kop: 'A' }
      ),
    /akun login/i
  );
  assert.throws(
    () =>
      assertResetScope({ ...actor, originScope: ['B'] }, { mode: 'period', asal_kop: 'A' }),
    /cakupan/i
  );
  assert.throws(
    () =>
      assertResetScope(
        { ...actor, permissions: ['transactions.reset.all'], originScope: ['A'] },
        { mode: 'all' }
      ),
    /seluruh Asal KOP/i
  );
  assertResetScope(actor, { mode: 'period', asal_kop: 'A', year: 2026, month: 4 });
});

test('preview binds a server snapshot to its actor and counts active, trash, revisions and drafts', async (t) => {
  const { previewTransactionReset } =
    await import('../src/features/explorer/transactionReset.service.js');
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  t.mock.method(sequelize, 'transaction', async (options, callback) =>
    callback(transaction)
  );
  const tables = {
    reports: [
      { id: 'april', year: 2026, month: 4 },
      { id: 'may', year: 2026, month: 5 },
    ],
    import_batches: [{ id: 'batch', report_id: 'april', asal_kop: 'A', status: 'review' }],
    transactions: [
      {
        id: 'opening',
        report_id: 'april',
        asal_kop: 'A',
        transaction_date: '2026-03-28',
        deleted_at: null,
      },
      { id: 'trash', report_id: 'april', asal_kop: 'A', deleted_at: new Date() },
    ],
    import_rows: [
      {
        id: 'row',
        import_batch_id: 'batch',
        transaction_id: null,
        matched_transaction_id: null,
      },
    ],
    transaction_revisions: [
      { id: 'revision', transaction_id: 'opening', import_row_id: null },
    ],
    master_revisions: [],
  };
  for (const [name, rows] of Object.entries(tables)) {
    t.mock.method(db[name], 'findAll', async () => rows);
  }
  let audit;
  t.mock.method(db.access_audit_logs, 'create', async (values) => {
    audit = values;
    return values;
  });
  const scope = { mode: 'period', asal_kop: 'A', year: 2026, month: 4 };
  const preview = await previewTransactionReset(actor, scope);
  assert.equal(preview.counts.active_transactions, 1);
  assert.equal(preview.counts.trashed_transactions, 1);
  assert.equal(preview.counts.draft_batches, 1);
  assert.equal(preview.counts.transaction_revisions, 1);
  assert.deepEqual(preview.conflicts, []);
  assert.equal(audit.performed_by_user_id, actor.userId);
  assert.equal(audit.access_session_id, actor.accessSessionId);
  assert.match(audit.after_data.digest, /^[a-f0-9]{64}$/);
  assert(!JSON.stringify(preview).includes('digest'));
});

test('a draft with stored report year/month belongs to that period even before its report exists', async (t) => {
  const { previewTransactionReset } =
    await import('../src/features/explorer/transactionReset.service.js');
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  t.mock.method(sequelize, 'transaction', async (options, callback) =>
    callback(transaction)
  );
  t.mock.method(db.reports, 'findAll', async () => []);
  t.mock.method(db.import_batches, 'findAll', async () => [
    {
      id: 'april',
      report_id: null,
      asal_kop: ' kop a ',
      status: 'review',
      validation_summary: { report_year: 2026, report_month: 4 },
    },
    {
      id: 'may',
      report_id: null,
      asal_kop: 'KOP A',
      status: 'review',
      validation_summary: { report_year: 2026, report_month: 5 },
    },
    { id: 'unknown', report_id: null, asal_kop: 'KOP A', status: 'review' },
  ]);
  for (const name of [
    'transactions',
    'import_rows',
    'transaction_revisions',
    'master_revisions',
  ])
    t.mock.method(db[name], 'findAll', async () => []);
  t.mock.method(db.access_audit_logs, 'create', async (values) => values);
  const preview = await previewTransactionReset(actor, {
    mode: 'period',
    asal_kop: 'KOP A',
    year: 2026,
    month: 4,
  });
  assert.equal(preview.counts.import_batches, 1);
  assert.equal(preview.counts.draft_batches, 1);
});
