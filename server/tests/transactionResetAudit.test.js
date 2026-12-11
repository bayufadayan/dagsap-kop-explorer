import assert from 'node:assert/strict';
import test from 'node:test';

import { db, sequelize } from '../src/config/database.js';

const actor = {
  accessType: 'user',
  userId: 'owner',
  accessSessionId: 'session',
  actorLabel: 'Bayu',
  originScope: null,
  permissions: ['transactions.reset.all', 'audit.view'],
};

function fixture(t) {
  const audit = new Map();
  const writes = [];
  const session = { id: actor.accessSessionId, user_id: actor.userId, access_type: 'user', expires_at: new Date(Date.now() + 60000), revoked_at: null };
  const currentPermissions = [...actor.permissions];
  t.mock.method(db.access_sessions, 'findByPk', async () => session);
  t.mock.method(db.users, 'findByPk', async () => ({ id: actor.userId, display_name: actor.actorLabel, is_active: true, origin_scope: null }));
  t.mock.method(db.user_permissions, 'findAll', async () => currentPermissions.map((code) => ({ permission_id: code })));
  t.mock.method(db.permissions, 'findAll', async () => currentPermissions.map((code) => ({ code })));
  const tables = {
    reports: [{ id: 'report', year: 2026, month: 4 }],
    import_batches: [
      { id: 'batch', report_id: 'report', asal_kop: 'A', status: 'committed' },
    ],
    transactions: [
      { id: 'tx', report_id: 'report', asal_kop: 'A', version: 1, debit: '5.00' },
    ],
    import_rows: [{ id: 'row', import_batch_id: 'batch', transaction_id: 'tx' }],
    transaction_revisions: [{ id: 'revision', transaction_id: 'tx', import_row_id: 'row' }],
    master_revisions: [
      {
        id: 'master-history',
        import_batch_id: 'batch',
        import_row_id: 'row',
        after_data: { name: 'master' },
      },
    ],
  };
  t.mock.method(sequelize, 'transaction', async (options, callback) => {
    const transaction = { LOCK: { UPDATE: 'UPDATE' }, finished: undefined };
    const before = structuredClone(tables);
    const beforeAudit = structuredClone(audit);
    try {
      const result = await callback(transaction);
      transaction.finished = 'commit';
      return result;
    } catch (error) {
      Object.assign(tables, before);
      audit.clear();
      for (const [key, value] of beforeAudit) audit.set(key, value);
      transaction.finished = 'rollback';
      throw error;
    }
  });
  for (const name of Object.keys(tables)) {
    t.mock.method(db[name], 'findAll', async () => tables[name]);
    t.mock.method(db[name], 'update', async (values) => {
      writes.push([name, values]);
      return [1];
    });
    t.mock.method(db[name], 'destroy', async () => {
      writes.push([name, 'destroy']);
      const count = tables[name].length;
      tables[name] = [];
      return count;
    });
  }
  t.mock.method(db.kasbons, 'destroy', async () => 0);
  t.mock.method(db.access_audit_logs, 'create', async (values) => {
    audit.set(values.id, structuredClone(values));
    return values;
  });
  t.mock.method(db.access_audit_logs, 'findByPk', async (id) =>
    structuredClone(audit.get(id))
  );
  t.mock.method(db.access_audit_logs, 'update', async (values, { where }) => {
    const row = audit.get(where.id);
    if (!row || (where.event_type && row.event_type !== where.event_type)) return [0];
    Object.assign(row, structuredClone(values));
    return [1];
  });
  return { tables, audit, writes, session, currentPermissions };
}

test('reset refuses a session revoked after the request was authenticated', async (t) => {
  const { previewTransactionReset, executeTransactionReset } = await import('../src/features/explorer/transactionReset.service.js');
  const { tables, session } = fixture(t);
  const preview = await previewTransactionReset(actor, { mode: 'all' });
  session.revoked_at = new Date();
  await assert.rejects(() => executeTransactionReset(actor, { preview_id: preview.preview_id, confirmation: 'RESET' }, 'test'), (error) => error.code === 'FORBIDDEN');
  assert.equal(tables.transactions.length, 1);
});

test('reset refuses permission revoked after the request was authenticated', async (t) => {
  const { previewTransactionReset, executeTransactionReset } = await import('../src/features/explorer/transactionReset.service.js');
  const { tables, currentPermissions } = fixture(t);
  const preview = await previewTransactionReset(actor, { mode: 'all' });
  currentPermissions.splice(currentPermissions.indexOf('transactions.reset.all'), 1);
  await assert.rejects(() => executeTransactionReset(actor, { preview_id: preview.preview_id, confirmation: 'RESET' }, 'test'), (error) => error.code === 'FORBIDDEN');
  assert.equal(tables.transactions.length, 1);
});

test('reset removes targets atomically, preserves masters, and returns the same result on replay', async (t) => {
  const { previewTransactionReset, executeTransactionReset } =
    await import('../src/features/explorer/transactionReset.service.js');
  const { tables, audit, writes } = fixture(t);
  const preview = await previewTransactionReset(actor, { mode: 'all' });
  const input = { preview_id: preview.preview_id, confirmation: 'RESET' };
  const result = await executeTransactionReset(actor, input, 'request');
  assert.equal(result.state, 'succeeded');
  assert.equal(result.deleted_counts.active_transactions, 1);
  assert.equal(tables.transactions.length, 0);
  assert.equal(tables.import_rows.length, 0);
  assert.equal(tables.import_batches.length, 0);
  assert.equal(tables.master_revisions[0].after_data.name, 'master');
  assert.equal(audit.get(input.preview_id).event_type, 'transactions.reset.succeeded');
  const destructiveWrites = writes.length;
  assert.deepEqual(await executeTransactionReset(actor, input, 'retry'), result);
  assert.equal(writes.length, destructiveWrites);
});

test('a changed snapshot with unchanged counts requires a fresh preview and performs no delete', async (t) => {
  const { previewTransactionReset, executeTransactionReset } =
    await import('../src/features/explorer/transactionReset.service.js');
  const { tables, audit, writes } = fixture(t);
  const preview = await previewTransactionReset(actor, { mode: 'all' });
  tables.transactions[0].debit = '10.00';
  await assert.rejects(
    () =>
      executeTransactionReset(
        actor,
        { preview_id: preview.preview_id, confirmation: 'RESET' },
        'request'
      ),
    (error) => error.status === 409
  );
  assert.equal(writes.length, 0);
  assert.equal(audit.get(preview.preview_id).after_data.state, 'failed');
});

test('failure during deletion rolls back target data and writes failed audit after rollback', async (t) => {
  const { previewTransactionReset, executeTransactionReset } =
    await import('../src/features/explorer/transactionReset.service.js');
  const { tables, audit } = fixture(t);
  const preview = await previewTransactionReset(actor, { mode: 'all' });
  t.mock.method(db.transactions, 'destroy', async () => {
    throw new Error('injected failure');
  });
  await assert.rejects(() =>
    executeTransactionReset(
      actor,
      { preview_id: preview.preview_id, confirmation: 'RESET' },
      'request'
    )
  );
  assert.equal(tables.transactions.length, 1);
  assert.equal(tables.transaction_revisions.length, 1);
  assert.equal(tables.import_rows.length, 1);
  assert.equal(audit.get(preview.preview_id).after_data.state, 'failed');
  assert(!JSON.stringify(audit.get(preview.preview_id)).includes('injected failure'));
});

test('foreign, expired and already started previews never delete data', async (t) => {
  const { previewTransactionReset, executeTransactionReset } =
    await import('../src/features/explorer/transactionReset.service.js');
  const { audit, writes } = fixture(t);
  const preview = await previewTransactionReset(actor, { mode: 'all' });
  const input = { preview_id: preview.preview_id, confirmation: 'RESET' };
  await assert.rejects(
    () => executeTransactionReset({ ...actor, userId: 'other' }, input, 'request'),
    (error) => error.status === 404
  );
  const record = audit.get(preview.preview_id);
  record.after_data.expires_at = '2000-01-01T00:00:00Z';
  await assert.rejects(
    () => executeTransactionReset(actor, input, 'request'),
    (error) => error.status === 409
  );
  record.after_data.expires_at = new Date(Date.now() + 60000).toISOString();
  record.event_type = 'transactions.reset.started';
  record.after_data.state = 'started';
  await assert.rejects(
    () => executeTransactionReset(actor, input, 'request'),
    (error) => error.status === 409
  );
  assert.equal(writes.length, 0);
});

test('failure to save the success audit rolls back deletion', async (t) => {
  const { previewTransactionReset, executeTransactionReset } = await import('../src/features/explorer/transactionReset.service.js');
  const { audit, tables } = fixture(t);
  const preview = await previewTransactionReset(actor, { mode: 'all' });
  t.mock.method(db.access_audit_logs, 'update', async (values, { where }) => {
    if (values.event_type === 'transactions.reset.succeeded') throw new Error('audit unavailable');
    const record = audit.get(where.id);
    Object.assign(record, structuredClone(values));
    return [1];
  });
  await assert.rejects(() => executeTransactionReset(actor, { preview_id: preview.preview_id, confirmation: 'RESET' }, 'test'));
  assert.equal(tables.transactions.length, 1);
  assert.equal(tables.import_rows.length, 1);
  assert.equal(audit.get(preview.preview_id).after_data.state, 'failed');
});

test('a failed preview audit prevents any deletion', async (t) => {
  const { previewTransactionReset } = await import('../src/features/explorer/transactionReset.service.js');
  const { writes } = fixture(t);
  t.mock.method(db.access_audit_logs, 'create', async () => { throw new Error('audit unavailable'); });
  await assert.rejects(() => previewTransactionReset(actor, { mode: 'all' }));
  assert.equal(writes.length, 0);
});
