import 'dotenv/config';

import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import mysql from 'mysql2/promise';
import { DataTypes } from 'sequelize';

test('concurrent inserts revalidate the gap and preserve audit and balances', {
  skip: process.env.RUN_INSERT_MYSQL_TESTS !== '1', timeout: 120000,
}, async (t) => {
  const name = `kop_${randomBytes(8).toString('hex')}_insert_test`;
  const original = process.env.DATABASE_NAME;
  assert.notEqual(name, original);
  const admin = await mysql.createConnection({ host: process.env.DATABASE_HOST || '127.0.0.1',
    port: Number(process.env.DATABASE_PORT || 3306), user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD });
  let created = false;
  let sequelize;
  try {
    await admin.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    created = true;
    process.env.DATABASE_NAME = name;
    const config = await import('../src/config/database.js');
    sequelize = config.sequelize;
    const { db } = config;
    assert.equal(sequelize.config.database, name);
    const require = createRequire(import.meta.url);
    const directory = new URL('../src/database/migrations/', import.meta.url);
    for (const file of (await readdir(directory)).filter((item) => item.endsWith('.cjs')).sort())
      await require(fileURLToPath(new URL(file, directory))).up(sequelize.getQueryInterface(), DataTypes);
    const now = new Date();
    const report = await db.reports.create({ id: randomUUID(), year: 2026, month: 4, created_at: now, updated_at: now });
    const user = await db.users.create({ id: randomUUID(), username: 'insert-test', display_name: 'Test', password_hash: 'test-only', created_at: now, updated_at: now });
    const session = await db.access_sessions.create({ id: randomUUID(), user_id: user.id, access_type: 'user', session_token_hash: 'a'.repeat(64), expires_at: now, created_at: now });
    const account = await db.accounts.create({ id: randomUUID(), code: '1000', name: 'Kas', is_active: true, created_at: now, updated_at: now });
    const division = await db.departments.create({ id: randomUUID(), name: 'Keuangan', normalized_name: 'keuangan', is_active: true, created_at: now, updated_at: now });
    await db.kop_origin_masters.create({ id: randomUUID(), name: 'Pusat', normalized_name: 'pusat', is_active: true, created_at: now, updated_at: now });
    async function seed(description, position, options = {}) {
      const fingerprint = randomBytes(32).toString('hex');
      return db.transactions.create({ id: randomUUID(), report_id: report.id, ledger_position: String(position), transaction_date: '2026-04-09', asal_kop: 'Pusat', period: 'April', description,
        account_id: account.id, account_code_snapshot: account.code, account_name_snapshot: account.name,
        department_id: division.id, department_name_snapshot: division.name, debit: '1.00', credit: '0.00',
        initial_fingerprint: fingerprint, current_fingerprint: fingerprint, revision_fingerprint: fingerprint,
        created_at: now, updated_at: now, ...options });
    }
    await seed('opening', 1, { record_type: 'opening_balance', reported_balance: '100.00' });
    const above = await seed('above', 2);
    const below = await seed('below', 3);
    const actor = { accessType: 'user', userId: user.id, scopeType: 'all', originScope: null, permissions: ['explorer.view', 'transactions.create', 'transactions.overwrite', 'imports.create'], accessSessionId: session.id, actorLabel: 'Test' };
    const { getTransactions } = await import('../src/features/explorer/explorer.service.js');
    const { createTransactions, validateManualTransactions } = await import('../src/features/explorer/transactionCreate.service.js');
    const view = { page: 1, limit: 20, sort_by: 'transaction_date', sort_order: 'asc' };
    const list = await getTransactions(actor, view);
    const gap = list.insert_gaps.find((item) => item.above_id === above.id && item.below_id === below.id);
    assert.ok(gap);
    const insertion = { above_id: above.id, below_id: below.id, above_version: above.version, below_version: below.version, view };
    const row = (description) => ({ transaction_date: '2026-04-09', period: 'April', pic_name: '', department_name: 'Keuangan', account_code: '1000', account_name: 'Kas', description, reference_no: '', debit: '5', credit: '0', reported_balance: '', depo_cabang: '', asal_kop: 'Pusat' });
    const input = (description) => ({ report_year: 2026, report_month: 4, rows: [row(description)], insertion,
      decisions: [{ row_number: 1, decision: 'insert' }], approved_masters: { accounts: [], departments: [], pics: [], branches: [] } });
    await validateManualTransactions(actor, input('first insert'));
    const results = await Promise.allSettled([createTransactions(actor, input('first insert')), createTransactions(actor, input('second insert'))]);
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
    assert.equal(results.find((result) => result.status === 'rejected').reason.code, 'INSERTION_POSITION_CHANGED');
    const id = results.find((result) => result.status === 'fulfilled').value.inserted_transaction_ids[0];
    const after = await getTransactions(actor, view);
    assert.deepEqual(after.data.map((item) => item.id), [after.data[0].id, above.id, id, below.id]);
    assert.deepEqual(after.data.map((item) => item.running_balance), ['100.00', '101.00', '106.00', '107.00']);
    const audit = await db.transaction_revisions.findOne({ where: { transaction_id: id } });
    assert.equal(audit.after_data.insertion.above_id, above.id);
    const { getTransactionRevisions } = await import('../src/features/explorer/transactionEdit.service.js');
    const insertedDescription = after.data.find((item) => item.id === id).description;
    const auditShare = { ...actor, accessType: 'share', permissions: ['explorer.view', 'audit.view'], sharedView: { view_config: { filters: { q: insertedDescription } } } };
    const revisions = await getTransactionRevisions(auditShare, id, { page: 1, limit: 20 });
    assert.equal(revisions.rows[0].after.insertion, undefined);
    await assert.rejects(createTransactions(actor, input('stale')), (error) => error.code === 'INSERTION_POSITION_CHANGED');
    const hiddenActor = { ...actor, accessType: 'share', sharedView: { view_config: { filters: { q: 'above' } } } };
    assert.deepEqual((await getTransactions(hiddenActor, view)).insert_gaps, []);
    await assert.rejects(createTransactions(hiddenActor, input('hidden')), (error) => error.code === 'INSERTION_POSITION_CHANGED');
    const filtered = await getTransactions(actor, { ...view, q: 'o' });
    assert.ok(filtered.data.some((item) => item.id === above.id));
    assert.ok(filtered.data.some((item) => item.id === below.id));
    assert.ok(!filtered.insert_gaps.some((item) => item.above_id === above.id && item.below_id === below.id));
    assert.deepEqual((await getTransactions(actor, { ...view, sort_order: 'desc' })).insert_gaps, []);

    const later = await seed('later', 1, { transaction_date: '2026-04-11' });
    const current = await getTransactions(actor, view);
    const nextGap = current.insert_gaps.find((item) => item.above_id === below.id && item.below_id === later.id);
    assert.ok(nextGap);
    const next = { ...input('middle'), insertion: { ...insertion, above_id: below.id, below_id: later.id, above_version: below.version, below_version: later.version } };
    next.rows = [{ ...row('middle 1'), transaction_date: '2026-04-10' }, { ...row('middle 2'), transaction_date: '2026-04-11' }];
    next.decisions = [{ row_number: 1, decision: 'insert' }, { row_number: 2, decision: 'insert' }];
    const inserted = await createTransactions(actor, next);
    const updated = await getTransactions(actor, view);
    assert.deepEqual(updated.data.slice(-4).map((item) => item.id), [below.id, ...inserted.inserted_transaction_ids, later.id]);

    const rollbackGap = updated.insert_gaps.find((item) => item.above_id === above.id && item.below_id === id);
    assert.ok(rollbackGap);
    const rollbackInput = { ...input('rollback test'), insertion: { ...insertion, above_id: above.id, below_id: id, above_version: rollbackGap.above_version, below_version: rollbackGap.below_version } };
    const beforePositions = (await db.transactions.findAll({ where: { report_id: report.id }, attributes: ['id', 'ledger_position'], order: [['id', 'ASC']], raw: true }));
    const createAudit = db.transaction_revisions.create;
    t.mock.method(db.transaction_revisions, 'create', async () => { throw new Error('audit failure'); });
    await assert.rejects(createTransactions(actor, rollbackInput), /audit failure/);
    db.transaction_revisions.create = createAudit;
    const afterPositions = (await db.transactions.findAll({ where: { report_id: report.id }, attributes: ['id', 'ledger_position'], order: [['id', 'ASC']], raw: true }));
    assert.deepEqual(afterPositions, beforePositions);

    const gapA = updated.insert_gaps.find((item) => item.above_id === above.id && item.below_id === id);
    const gapB = updated.insert_gaps.find((item) => item.above_id === id && item.below_id === below.id);
    const withGap = (description, gap) => ({ ...input(description), insertion: {
      ...insertion, above_id: gap.above_id, below_id: gap.below_id,
      above_version: gap.above_version, below_version: gap.below_version,
    } });
    const independent = await Promise.all([createTransactions(actor, withGap('parallel A', gapA)), createTransactions(actor, withGap('parallel B', gapB))]);
    assert.deepEqual(independent.map((item) => item.inserted), [1, 1]);
    const refreshed = await getTransactions(actor, view);
    const currentGap = refreshed.insert_gaps.find((item) => item.above_id === below.id);
    const normal = input('normal parallel');
    delete normal.insertion;
    const mixed = await Promise.all([createTransactions(actor, withGap('insert parallel', currentGap)), createTransactions(actor, normal)]);
    assert.deepEqual(mixed.map((item) => item.inserted), [1, 1]);

    const savedView = await db.saved_views.create({ id: randomUUID(), owner_user_id: user.id, name: 'View test', view_config: { filters: {} }, created_at: now, updated_at: now });
    const link = await db.share_links.create({ id: randomUUID(), token_hash: 'b'.repeat(64), recipient_label: 'Share test', created_by_user_id: user.id, saved_view_id: savedView.id, scope_type: 'all', expires_at: new Date(Date.now() + 3600000), created_at: now, updated_at: now });
    for (const code of ['explorer.view', 'transactions.create']) {
      const permission = await db.permissions.create({ id: randomUUID(), code, name: code, created_at: now });
      await db.share_link_permissions.create({ id: randomUUID(), share_link_id: link.id, permission_id: permission.id, created_at: now });
    }
    const shareSession = await db.access_sessions.create({ id: randomUUID(), share_link_id: link.id, access_type: 'share', session_token_hash: 'c'.repeat(64), expires_at: new Date(Date.now() + 3600000), created_at: now });
    const { getSessionActor } = await import('../src/features/access/session.service.js');
    const staleActor = await getSessionActor(shareSession);
    const latest = await getTransactions(staleActor, view);
    const staleGap = latest.insert_gaps.find((item) => item.above_id === above.id);
    await savedView.update({ view_config: { filters: { q: 'nothing visible' } }, version: 2 });
    await assert.rejects(createTransactions(staleActor, withGap('share stale', staleGap)), (error) => error.code === 'INSERTION_POSITION_CHANGED');
    const repairView = await getTransactions(actor, view);
    const repairGap = repairView.insert_gaps.find((item) => item.above_id === above.id);
    const repairInput = withGap('valid after skip', repairGap);
    repairInput.rows = [{ ...row('invalid skipped'), transaction_date: '' }, row('valid after skip')];
    repairInput.decisions = [{ row_number: 1, decision: 'skip' }, { row_number: 2, decision: 'insert' }];
    const repairReview = await validateManualTransactions(actor, repairInput);
    assert.equal(repairReview.rows[0].status, 'invalid');
    assert.equal((await createTransactions(actor, repairInput)).inserted, 1);

    const batch = await db.import_batches.create({ id: randomUUID(), report_id: report.id, filename: 'synthetic.xlsx', asal_kop: 'Pusat', file_sha256: randomBytes(32).toString('hex'), file_size_bytes: 100, sheet_name: 'Sheet1', status: 'review', validation_summary: { report_year: 2026, report_month: 4 }, reconciliation_status: 'not_available', total_rows: 1, color: '#123456', initiated_by_user_id: user.id, access_session_id: session.id, actor_label_snapshot: 'Test', created_at: now, updated_at: now });
    const picDivision = await db.departments.create({ id: randomUUID(), name: 'Divisi PIC', normalized_name: 'divisi pic', is_active: true, created_at: now, updated_at: now });
    await db.import_rows.create({ id: randomUUID(), import_batch_id: batch.id, row_number: 1, row_type: 'transaction', raw_data: {}, normalized_data: { ...row('synthetic import'), department_name: 'Divisi PIC', pic_name: 'PIC Otomatis', record_type: 'transaction', debit: '3.00', credit: '0.00', reported_balance: null }, match_status: 'new', decision: 'pending', validation_issues: [], created_at: now });
    const { commitOfficialImport } = await import('../src/features/imports/imports.commit.js');
    const { commitImportSchema } = await import('../src/features/imports/imports.validation.js');
    const commitInput = commitImportSchema.parse({ review_version: 1, approved_masters: { accounts: [], departments: [], pics: [], branches: [] } });
    const forImportRace = await getTransactions(actor, view);
    const importGap = forImportRace.insert_gaps.find((item) => item.above_id === above.id);
    const originalFindReport = db.reports.findOne;
    let arrived = 0;
    let release;
    const barrier = new Promise((resolve) => { release = resolve; });
    t.mock.method(db.reports, 'findOne', async function (options) {
      if (options.lock && arrived < 2) {
        arrived += 1;
        if (arrived === 2) release();
        await barrier;
      }
      return originalFindReport.call(this, options);
    });
    const [insertRace, importRace] = await Promise.all([
      createTransactions(actor, withGap('parallel with import', importGap)),
      commitOfficialImport(actor, batch.id, commitInput),
    ]);
    db.reports.findOne = originalFindReport;
    assert.equal(insertRace.inserted, 1);
    assert.equal(importRace.inserted, 1);
    const importedPic = await db.pic_mappings.findOne({ where: { normalized_name: 'pic otomatis', department_id: picDivision.id } });
    assert.ok(importedPic?.is_active);
    assert.ok(await db.master_revisions.findOne({ where: { entity_id: importedPic.id, import_batch_id: batch.id } }));
    const finalList = await getTransactions(actor, view);
    assert.ok(finalList.data.some((item) => item.description === 'synthetic import'));
    assert.ok(finalList.data.some((item) => item.id === insertRace.inserted_transaction_ids[0]));

    const importedRow = await db.import_rows.findOne({ where: { import_batch_id: batch.id } });
    const { previewImportRollback, rollbackImportBatch } = await import('../src/features/imports/imports.rollback.js');
    await db.pic_mappings.create({ id: randomUUID(), name: 'PIC Lain', normalized_name: 'pic lain', department_id: picDivision.id, is_active: true, version: 1, created_at: now, updated_at: now });
    await seed('transaksi PIC lain', 500, { department_id: picDivision.id, department_name_snapshot: picDivision.name, pic_name: 'PIC Lain' });
    const rollbackPreview = await previewImportRollback(actor, batch.id);
    assert.equal(rollbackPreview.summary.safe_transactions, 1);
    await rollbackImportBatch(actor, batch.id, { expected_rollback_revision: rollbackPreview.rollback_revision });
    assert.ok((await db.transactions.findByPk(importedRow.transaction_id)).deleted_at);
    assert.equal((await importedPic.reload()).is_active, false);

    await db.pic_mappings.create({ id: randomUUID(), name: 'PIC Bersamaan', normalized_name: 'pic bersamaan', department_id: division.id, is_active: true, version: 1, created_at: now, updated_at: now });
    const concurrentBatches = [];
    for (const label of ['A', 'B']) {
      const concurrentBatch = await db.import_batches.create({ id: randomUUID(), report_id: report.id, filename: `pic-${label}.xlsx`, asal_kop: 'Pusat', file_sha256: randomBytes(32).toString('hex'), file_size_bytes: 100, sheet_name: 'Sheet1', status: 'review', validation_summary: { report_year: 2026, report_month: 4 }, reconciliation_status: 'not_available', total_rows: 1, color: '#123456', initiated_by_user_id: user.id, access_session_id: session.id, actor_label_snapshot: 'Test', created_at: now, updated_at: now });
      await db.import_rows.create({ id: randomUUID(), import_batch_id: concurrentBatch.id, row_number: 1, row_type: 'transaction', raw_data: {}, normalized_data: { ...row(`concurrent PIC ${label}`), department_name: 'Divisi PIC', pic_name: 'PIC Bersamaan', record_type: 'transaction', debit: '3.00', credit: '0.00', reported_balance: null }, match_status: 'new', decision: 'pending', validation_issues: [], created_at: now });
      concurrentBatches.push(concurrentBatch);
    }
    const concurrentImports = await Promise.all(concurrentBatches.map((item) => commitOfficialImport(actor, item.id, commitInput)));
    assert.deepEqual(concurrentImports.map((item) => item.inserted), [1, 1]);
    assert.equal(await db.pic_mappings.count({ where: { normalized_name: 'pic bersamaan', department_id: picDivision.id } }), 1);
    const failureBatch = await db.import_batches.create({ id: randomUUID(), report_id: report.id, filename: 'pic-failure.xlsx', asal_kop: 'Pusat', file_sha256: randomBytes(32).toString('hex'), file_size_bytes: 100, sheet_name: 'Sheet1', status: 'review', validation_summary: { report_year: 2026, report_month: 4 }, reconciliation_status: 'not_available', total_rows: 1, color: '#123456', initiated_by_user_id: user.id, access_session_id: session.id, actor_label_snapshot: 'Test', created_at: now, updated_at: now });
    await db.import_rows.create({ id: randomUUID(), import_batch_id: failureBatch.id, row_number: 1, row_type: 'transaction', raw_data: {}, normalized_data: { ...row('PIC gagal'), department_name: 'Divisi PIC', pic_name: 'PIC Gagal', record_type: 'transaction', debit: '3.00', credit: '0.00', reported_balance: null }, match_status: 'new', decision: 'pending', validation_issues: [], created_at: now });
    const originalMasterAudit = db.master_revisions.create;
    t.mock.method(db.master_revisions, 'create', async () => { throw new Error('audit PIC gagal'); });
    await assert.rejects(commitOfficialImport(actor, failureBatch.id, commitInput), /audit PIC gagal/);
    db.master_revisions.create = originalMasterAudit;
    assert.equal(await db.pic_mappings.count({ where: { normalized_name: 'pic gagal' } }), 0);
    assert.equal((await failureBatch.reload()).status, 'review');

    const trashed = await seed('trash shift', 100, { deleted_at: now });
    const beforeRestore = await getTransactions(actor, view);
    const trashGap = beforeRestore.insert_gaps.find((item) => item.above_id === above.id);
    await createTransactions(actor, withGap('shift trash', trashGap));
    assert.equal(String((await db.transactions.findByPk(trashed.id)).ledger_position), '101');
    const { changeTransactionDeletion } = await import('../src/features/explorer/transactionTrash.service.js');
    await changeTransactionDeletion(actor, trashed.id, { expected_version: 1, reason: 'test restore' }, 'restore');
    assert.equal((await db.transactions.findByPk(trashed.id)).deleted_at, null);

    const { editTransaction } = await import('../src/features/explorer/transactionEdit.service.js');
    await editTransaction(actor, trashed.id, { expected_version: 2, changes: { transaction_date: '2026-04-11' }, reason: 'test move' });
    const moved = await db.transactions.findByPk(trashed.id);
    const destination = await db.transactions.findAll({ where: { report_id: report.id, transaction_date: '2026-04-11' }, order: [['ledger_position', 'DESC']] });
    assert.equal(destination[0].id, moved.id);

    const targetInput = input('overwrite target');
    delete targetInput.insertion;
    const targetId = (await createTransactions(actor, targetInput)).inserted_transaction_ids[0];
    const target = await db.transactions.findByPk(targetId);
    const overwriteBatch = await db.import_batches.create({ id: randomUUID(), report_id: report.id, filename: 'overwrite.xlsx', asal_kop: 'Pusat', file_sha256: randomBytes(32).toString('hex'), file_size_bytes: 100, sheet_name: 'Sheet1', status: 'review', validation_summary: { report_year: 2026, report_month: 4 }, reconciliation_status: 'not_available', total_rows: 1, color: '#123456', initiated_by_user_id: user.id, access_session_id: session.id, actor_label_snapshot: 'Test', created_at: now, updated_at: now });
    const overwriteRow = await db.import_rows.create({ id: randomUUID(), import_batch_id: overwriteBatch.id, row_number: 1, row_type: 'transaction', raw_data: {}, normalized_data: { ...row('overwrite target'), record_type: 'transaction', debit: '11.00', credit: '0.00', reported_balance: null }, match_status: 'amount_candidate', match_details: { expected_transaction_version: target.version }, matched_transaction_id: target.id, decision: 'pending', validation_issues: [], created_at: now });
    const overwriteInput = commitImportSchema.parse({ review_version: 1, approved_masters: { accounts: [], departments: [], pics: [], branches: [] }, row_decisions: [{ row_id: overwriteRow.id, decision: 'overwrite', expected_transaction_version: target.version }] });
    assert.equal((await commitOfficialImport(actor, overwriteBatch.id, overwriteInput)).updated, 1);
    const largeView = { ...view, limit: 100 };
    const beforeShift = await getTransactions(actor, largeView);
    const gapBeforeTarget = beforeShift.insert_gaps.find((item) => item.below_id === target.id);
    assert.ok(gapBeforeTarget);
    const shiftInput = withGap('shift overwritten target', gapBeforeTarget);
    shiftInput.insertion.view = largeView;
    await createTransactions(actor, shiftInput);
    const shiftedPosition = String((await db.transactions.findByPk(target.id)).ledger_position);
    const overwritePreview = await previewImportRollback(actor, overwriteBatch.id);
    assert.equal(overwritePreview.summary.safe_transactions, 1);
    await rollbackImportBatch(actor, overwriteBatch.id, { expected_rollback_revision: overwritePreview.rollback_revision });
    const restored = await db.transactions.findByPk(target.id);
    assert.equal(String(restored.ledger_position), shiftedPosition);
    assert.equal(String(restored.debit), '5.00');
  } finally {
    if (sequelize) await sequelize.close();
    if (original === undefined) delete process.env.DATABASE_NAME;
    else process.env.DATABASE_NAME = original;
    if (created) await admin.query(`DROP DATABASE \`${name}\``);
    await admin.end();
  }
});
