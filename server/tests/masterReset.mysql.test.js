import 'dotenv/config';

import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import mysql from 'mysql2/promise';
import { DataTypes } from 'sequelize';

test('department import and master reset use isolated MySQL with stale preview protection', { skip: process.env.RUN_MASTER_RESET_MYSQL_TESTS !== '1', timeout: 120000 }, async () => {
  const name = `kop_${randomBytes(8).toString('hex')}_master_test`;
  const old = process.env.DATABASE_NAME;
  assert.notEqual(name, old);
  const admin = await mysql.createConnection({ host: process.env.DATABASE_HOST || '127.0.0.1', port: Number(process.env.DATABASE_PORT || 3306), user: process.env.DATABASE_USER, password: process.env.DATABASE_PASSWORD });
  let created = false;
  let connection;
  try {
    await admin.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    created = true;
    process.env.DATABASE_NAME = name;
    const { db, sequelize } = await import('../src/config/database.js');
    connection = sequelize;
    const require = createRequire(import.meta.url);
    const folder = new URL('../src/database/migrations/', import.meta.url);
    const legacyId = randomUUID();
    for (const file of (await readdir(folder)).filter((entry) => entry.endsWith('.cjs')).sort()) {
      if (file === '20261201130000-add-department-fina-fields.cjs')
        await connection.query('INSERT INTO department_masters (id, name, normalized_name, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())', { replacements: [legacyId, 'Lama', 'lama'] });
      await require(fileURLToPath(new URL(file, folder))).up(connection.getQueryInterface(), DataTypes);
    }
    const legacy = await db.depo_cabang_masters.findByPk(legacyId);
    assert.equal(legacy.name, 'Lama');
    assert.equal(legacy.fina_department_code, null);
    await legacy.destroy();
    const now = new Date();
    const user = await db.users.create({ id: randomUUID(), username: 'master-test', display_name: 'Test', password_hash: 'test', created_at: now, updated_at: now });
    const session = await db.access_sessions.create({ id: randomUUID(), user_id: user.id, access_type: 'user', session_token_hash: 'a'.repeat(64), expires_at: new Date(Date.now() + 600000), created_at: now });
    const permission = await db.permissions.create({ id: randomUUID(), code: 'masters.reset.depo-cabang', name: 'Reset Departemen', can_assign_to_share: false, created_at: now });
    const grant = await db.user_permissions.create({ id: randomUUID(), user_id: user.id, permission_id: permission.id, created_at: now });
    const actor = { accessType: 'user', userId: user.id, scopeType: 'all', originScope: null, accessSessionId: session.id, actorLabel: 'Test', permissions: ['masters.reset.depo-cabang'] };
    const { previewDepartmentImport, commitDepartmentImport } = await import('../src/features/masters/departmentImport.service.js');
    const rows = [{ row_number: 2, name: 'RPA', fina_department_code: '0010' }];
    assert.equal((await previewDepartmentImport(actor, { rows })).issues.length, 0);
    assert.equal((await commitDepartmentImport(actor, { rows })).imported, 1);
    assert.equal((await db.depo_cabang_masters.findOne()).fina_department_code, '0010');
    await db.depo_cabang_masters.update({ aliases: ['RPA-ALIAS'] }, { where: { name: 'RPA' } });
    assert.equal((await previewDepartmentImport(actor, { rows: [{ row_number: 2, name: 'rpa-alias' }] })).issues.length, 1);
    assert.equal((await previewDepartmentImport(actor, { rows })).issues.length, 1);
    await assert.rejects(commitDepartmentImport(actor, { rows }));
    await assert.rejects(commitDepartmentImport(actor, { rows: [{ row_number: 2, name: 'RPA' }, { row_number: 3, name: 'Baru' }] }));
    assert.equal(await db.depo_cabang_masters.count(), 1);
    const raceImport = { rows: [{ row_number: 2, name: 'Race Department' }] };
    const importResults = await Promise.allSettled([commitDepartmentImport(actor, raceImport), commitDepartmentImport(actor, raceImport)]);
    assert.equal(importResults.filter((item) => item.status === 'fulfilled').length, 1);
    const { previewMasterReset, executeMasterReset } = await import('../src/features/masters/masterReset.service.js');
    const batch = await db.import_batches.create({ id: randomUUID(), filename: 'lama.xlsx', file_sha256: 'b'.repeat(64), file_size_bytes: 1, status: 'committed', color: '#008844', access_session_id: session.id, actor_label_snapshot: 'Test', created_at: now, updated_at: now });
    const importedRevision = await db.master_revisions.findOne({ where: { entity_type: 'depo_cabang' } });
    await importedRevision.update({ source: 'import', import_batch_id: batch.id });
    const importBlocked = await previewMasterReset(actor, { type: 'depo-cabang' });
    assert(importBlocked.conflicts.some((item) => item.includes('lama.xlsx')));
    await batch.update({ status: 'rolled_back' });
    const preview = await previewMasterReset(actor, { type: 'depo-cabang' });
    assert.equal(preview.conflicts.length, 0);
    assert.equal(preview.counts.masters, 2);
    await grant.destroy();
    await assert.rejects(executeMasterReset(actor, { preview_id: preview.preview_id }, 'test'), (error) => error.code === 'FORBIDDEN');
    await db.user_permissions.create({ id: randomUUID(), user_id: user.id, permission_id: permission.id, created_at: now });
    await db.depo_cabang_masters.update({ fina_department_code: '0020' }, { where: { name: 'RPA' } });
    await assert.rejects(executeMasterReset(actor, { preview_id: preview.preview_id }, 'test'), (error) => error.code === 'MASTER_RESET_CHANGED');
    assert.equal(await db.depo_cabang_masters.count(), 2);
    const fresh = await previewMasterReset(actor, { type: 'depo-cabang' });
    const rejectAudit = (instance) => { if (instance.event_type === 'masters.reset.succeeded') throw new Error('audit gagal'); };
    db.access_audit_logs.addHook('beforeUpdate', 'test-reset-audit-failure', rejectAudit);
    await assert.rejects(executeMasterReset(actor, { preview_id: fresh.preview_id }, 'test'), /audit gagal/);
    db.access_audit_logs.removeHook('beforeUpdate', 'test-reset-audit-failure');
    assert.equal(await db.depo_cabang_masters.count(), 2);
    assert.equal(await db.master_revisions.count(), 2);
    const result = await Promise.allSettled([executeMasterReset(actor, { preview_id: fresh.preview_id }, 'test'), executeMasterReset(actor, { preview_id: fresh.preview_id }, 'test')]);
    assert.equal(result.filter((item) => item.status === 'fulfilled').length, 1);
    assert.equal(await db.depo_cabang_masters.count(), 0);
    assert.equal(await db.master_revisions.count(), 0);
    assert.equal(await db.access_audit_logs.count({ where: { event_type: 'masters.reset.succeeded' } }), 1);
    await commitDepartmentImport(actor, { rows: [{ row_number: 2, name: 'Sebelum Race' }] });
    const racePreview = await previewMasterReset(actor, { type: 'depo-cabang' });
    const [resetRace, createRace] = await Promise.allSettled([
      executeMasterReset(actor, { preview_id: racePreview.preview_id }, 'test'),
      commitDepartmentImport(actor, { rows: [{ row_number: 2, name: 'Saat Race' }] }),
    ]);
    if (createRace.status === 'fulfilled') assert(await db.depo_cabang_masters.findOne({ where: { normalized_name: 'saat race' } }));
    if (resetRace.status === 'rejected') assert(await db.depo_cabang_masters.findOne({ where: { normalized_name: 'sebelum race' } }));
    const cleanupPreview = await previewMasterReset(actor, { type: 'depo-cabang' });
    await executeMasterReset(actor, { preview_id: cleanupPreview.preview_id }, 'test');
    const accountPermission = await db.permissions.create({ id: randomUUID(), code: 'masters.reset.accounts', name: 'Reset COA', can_assign_to_share: false, created_at: now });
    await db.user_permissions.create({ id: randomUUID(), user_id: user.id, permission_id: accountPermission.id, created_at: now });
    const accountActor = { ...actor, permissions: [...actor.permissions, 'masters.reset.accounts'] };
    const { createMaster } = await import('../src/features/masters/masters.service.js');
    const account = await createMaster('accounts', accountActor, { code: '1000', name: 'Kas' });
    const report = await db.reports.create({ id: randomUUID(), year: 2026, month: 1, created_at: now, updated_at: now });
    const transaction = await db.transactions.create({ id: randomUUID(), report_id: report.id, ledger_position: '1', transaction_date: '2026-01-01', period: 'I', record_type: 'transaction', account_id: account.id, description: 'test', debit: '0', credit: '0', initial_fingerprint: 'a'.repeat(64), current_fingerprint: 'a'.repeat(64), revision_fingerprint: 'a'.repeat(64), deleted_at: now, created_at: now, updated_at: now });
    const blocked = await previewMasterReset(accountActor, { type: 'accounts' });
    assert(blocked.conflicts.some((item) => item.includes('Terhapus')));
    await assert.rejects(executeMasterReset(accountActor, { preview_id: blocked.preview_id }, 'test'));
    assert.equal(await db.accounts.count(), 1);
    await transaction.update({ account_id: null });
    await db.transaction_revisions.create({ id: randomUUID(), transaction_id: transaction.id, version: 1, action: 'update', source: 'web', before_data: { account_id: account.id }, after_data: { account_id: null }, new_fingerprint: 'a'.repeat(64), access_session_id: session.id, actor_label_snapshot: 'Test', created_at: now });
    const historicBlock = await previewMasterReset(accountActor, { type: 'accounts' });
    assert(historicBlock.conflicts.some((item) => item.includes('riwayat transaksi')));
    for (const code of ['masters.reset.departments', 'masters.reset.pic-mappings', 'masters.reset.kop-origins']) {
      const item = await db.permissions.create({ id: randomUUID(), code, name: code, can_assign_to_share: false, created_at: now });
      await db.user_permissions.create({ id: randomUUID(), user_id: user.id, permission_id: item.id, created_at: now });
    }
    const allActor = { ...actor, permissions: [...actor.permissions, 'masters.reset.departments', 'masters.reset.pic-mappings', 'masters.reset.kop-origins'] };
    const division = await db.departments.create({ id: randomUUID(), name: 'Divisi Test', normalized_name: 'divisi test', is_active: true, version: 1, created_at: now, updated_at: now });
    await db.pic_mappings.create({ id: randomUUID(), name: 'PIC Test', normalized_name: 'pic test', department_id: division.id, is_active: true, version: 1, created_at: now, updated_at: now });
    const divisionBlocked = await previewMasterReset(allActor, { type: 'departments' });
    assert(divisionBlocked.conflicts.some((item) => item.includes('PIC')));
    const picPreview = await previewMasterReset(allActor, { type: 'pic-mappings' });
    await executeMasterReset(allActor, { preview_id: picPreview.preview_id }, 'test');
    const divisionPreview = await previewMasterReset(allActor, { type: 'departments' });
    await executeMasterReset(allActor, { preview_id: divisionPreview.preview_id }, 'test');
    assert.equal(await db.departments.count(), 0);
    await db.kop_origin_masters.create({ id: randomUUID(), name: 'Origin Test', normalized_name: 'origin test', is_active: true, version: 1, created_at: now, updated_at: now });
    const other = await db.users.create({ id: randomUUID(), username: 'scoped-user', display_name: 'Scoped', password_hash: 'test', origin_scope: ['Origin Test'], created_at: now, updated_at: now });
    const originBlocked = await previewMasterReset(allActor, { type: 'kop-origins' });
    assert(originBlocked.conflicts.some((item) => item.includes('cakupan')));
    await other.update({ origin_scope: null });
    const originPreview = await previewMasterReset(allActor, { type: 'kop-origins' });
    await executeMasterReset(allActor, { preview_id: originPreview.preview_id }, 'test');
    assert.equal(await db.kop_origin_masters.count(), 0);
    const migration = require(fileURLToPath(new URL('20261201130000-add-department-fina-fields.cjs', folder)));
    await migration.down(connection.getQueryInterface());
    const columns = await connection.getQueryInterface().describeTable('department_masters');
    assert.equal(columns.fina_department_code, undefined);
  } finally {
    process.env.DATABASE_NAME = old;
    if (connection) await connection.close();
    if (created) await admin.query(`DROP DATABASE \`${name}\``);
    await admin.end();
  }
});
