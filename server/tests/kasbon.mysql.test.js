import 'dotenv/config';

import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import mysql from 'mysql2/promise';
import { DataTypes } from 'sequelize';

test('migrations create kasbon storage linked to transactions', { skip: process.env.RUN_KASBON_MYSQL_TESTS !== '1', timeout: 120000 }, async () => {
  const name = `kop_${randomBytes(8).toString('hex')}_kasbon_test`;
  const admin = await mysql.createConnection({ host: process.env.DATABASE_HOST || '127.0.0.1', port: Number(process.env.DATABASE_PORT || 3306), user: process.env.DATABASE_USER, password: process.env.DATABASE_PASSWORD });
  let sequelize;
  try {
    await admin.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    process.env.DATABASE_NAME = name;
    const config = await import('../src/config/database.js');
    ({ sequelize } = config);
    const { db } = config;
    const require = createRequire(import.meta.url);
    const directory = new URL('../src/database/migrations/', import.meta.url);
    for (const file of (await readdir(directory)).filter((item) => item.endsWith('.cjs')).sort()) {
      await require(fileURLToPath(new URL(file, directory))).up(sequelize.getQueryInterface(), DataTypes);
    }
    const columns = await sequelize.getQueryInterface().describeTable('kasbons');
    assert.ok(columns.transaction_id);
    assert.ok(columns.amount);
    assert.ok(columns.sequence);
    assert.ok(columns.realized_at);
    assert.ok(columns.deleted_at);
    const now = new Date();
    await db.reports.create({ id: randomUUID(), year: 2026, month: 10, created_at: now, updated_at: now });
    await db.accounts.create({ id: randomUUID(), code: '6100', name: 'BBM', is_active: true, created_at: now, updated_at: now });
    await db.departments.create({ id: randomUUID(), name: 'Driver', normalized_name: 'driver', is_active: true, created_at: now, updated_at: now });
    await db.kop_origin_masters.create({ id: randomUUID(), name: 'Madiun', normalized_name: 'madiun', is_active: true, created_at: now, updated_at: now });
    const user = await db.users.create({ id: randomUUID(), username: 'kasbon-test', display_name: 'Test', password_hash: 'test-only', created_at: now, updated_at: now });
    const session = await db.access_sessions.create({ id: randomUUID(), user_id: user.id, access_type: 'user', session_token_hash: 'a'.repeat(64), expires_at: now, created_at: now });
    const actor = { accessType: 'user', userId: user.id, scopeType: 'all', originScope: null, permissions: ['explorer.view', 'transactions.create'], accessSessionId: session.id, actorLabel: 'Test' };
    const input = { report_year: 2026, report_month: 10, rows: [{ transaction_date: '2026-09-29', period: 'I', pic_name: '', department_name: 'Driver', account_code: '6100', account_name: 'BBM', description: 'Solar', reference_no: '', debit: '0', credit: '0', reported_balance: '', depo_cabang: '', asal_kop: 'Madiun', is_kasbon: true, kasbon_amount: '150000' }], decisions: [{ row_number: 1, decision: 'insert' }], approved_masters: { accounts: [], departments: [], pics: [], branches: [] } };
    const { createTransactionsSchema } = await import('../src/features/explorer/transactionCreate.validation.js');
    const { createTransactions } = await import('../src/features/explorer/transactionCreate.service.js');
    const result = await createTransactions(actor, createTransactionsSchema.parse(input));
    const record = await db.transactions.findByPk(result.inserted_transaction_ids[0]);
    const kasbon = await db.kasbons.findOne({ where: { transaction_id: record.id } });
    assert.equal(String(record.credit), '0.00');
    assert.equal(String(kasbon.amount), '150000.00');
    assert.equal(kasbon.sequence, 1);
    assert.equal(kasbon.realized_at, null);
    const { editKasbonAmount, editRealization, listKasbons, releaseKasbon } = await import('../src/features/kasbon/kasbon.service.js');
    await editKasbonAmount(actor, kasbon.id, { amount: '160000', expected_version: record.version, reason: 'Koreksi jumlah kasbon' });
    await kasbon.reload();
    await record.reload();
    assert.equal(String(kasbon.amount), '160000.00');
    const list = await listKasbons(actor, { page: 1, limit: 50 });
    assert.equal(list.rows.length, 1);
    assert.equal(list.rows[0].number, '2610001');
    assert.equal(list.rows[0].description, 'Solar');
    const otherOrigin = { ...actor, originScope: ['Surabaya'] };
    assert.equal((await listKasbons(otherOrigin, { page: 1, limit: 50 })).rows.length, 0);
    await assert.rejects(releaseKasbon(otherOrigin, kasbon.id, { amount: '100', reference_no: 'X', realized_at: '2026-10-02', expected_version: record.version, reason: 'Realisasi kasbon' }));
    const { editTransaction } = await import('../src/features/explorer/transactionEdit.service.js');
    await assert.rejects(editTransaction(actor, record.id, { expected_version: record.version, changes: { credit: '100.00' }, reason: 'Koreksi nominal' }), (error) => error.code === 'KASBON_NOT_RELEASED');
    await releaseKasbon(actor, kasbon.id, { amount: '95100', reference_no: 'GWBKK_MD2609001', realized_at: '2026-10-02', expected_version: record.version, reason: 'Realisasi kasbon' });
    await record.reload();
    await kasbon.reload();
    assert.equal(String(record.credit), '95100.00');
    assert.equal(record.reference_no, 'GWBKK_MD2609001');
    const { transactionFingerprint } = await import('../src/features/imports/imports.fingerprint.js');
    assert.equal(record.current_fingerprint, transactionFingerprint({ ...record.get({ plain: true }), account_code: record.account_code_snapshot }, 2026, 10));
    assert.equal(kasbon.realized_at, '2026-10-02');
    assert.equal(record.transaction_date, '2026-09-29');
    await editRealization(actor, kasbon.id, { amount: '200000', reference_no: 'KOREKSI', realized_at: '2026-10-03', expected_version: record.version, reason: 'Koreksi realisasi' });
    await record.reload();
    await kasbon.reload();
    assert.equal(String(record.credit), '200000.00');
    assert.equal(record.reference_no, 'KOREKSI');
    assert.equal(kasbon.realized_at, '2026-10-03');
    await editTransaction(actor, record.id, { expected_version: record.version, changes: { transaction_date: '2026-09-28' }, reason: 'Koreksi tanggal kasbon' });
    await record.reload();
    const correctedReport = await db.reports.findByPk(record.report_id);
    assert.equal(correctedReport.month, 9);
    const updatedList = await listKasbons(actor, { page: 1, limit: 50 });
    assert.equal(updatedList.rows[0].number, '2609001');
    const moveAudit = await db.transaction_revisions.findOne({ where: { transaction_id: record.id, version: record.version } });
    assert.equal(moveAudit.before_data.kasbon_sequence, 1);
    assert.equal(moveAudit.after_data.kasbon_sequence, 1);
    const amountAudit = await db.transaction_revisions.findOne({ where: { transaction_id: record.id, version: 2 } });
    assert.equal(amountAudit.before_data.kasbon_amount, '150000.00');
    assert.equal(amountAudit.after_data.kasbon_amount, '160000');
    const { changeTransactionDeletion } = await import('../src/features/explorer/transactionTrash.service.js');
    await changeTransactionDeletion(actor, record.id, { expected_version: record.version, reason: 'Kasbon batal' }, 'soft_delete');
    await kasbon.reload();
    await record.reload();
    assert.ok(kasbon.deleted_at);
    assert.ok(record.deleted_at);
    assert.equal((await listKasbons(actor, { page: 1, limit: 50 })).rows.length, 0);
    await assert.rejects(changeTransactionDeletion(actor, record.id, { expected_version: record.version, reason: 'Pulihkan kasbon' }, 'restore'));
    const inputs = ['Solar kedua', 'Solar ketiga'].map((description) => ({ ...input, rows: [{ ...input.rows[0], description }] }));
    const created = await Promise.all(inputs.map((item) => createTransactions(actor, createTransactionsSchema.parse(item))));
    const createdKasbons = await Promise.all(created.map((item) => db.kasbons.findOne({ where: { transaction_id: item.inserted_transaction_ids[0] } })));
    assert.deepEqual(createdKasbons.map((item) => item.sequence).sort(), [1, 2]);
    const { validateManualTransactions } = await import('../src/features/explorer/transactionCreate.service.js');
    const duplicateInput = { ...inputs[0], rows: [{ ...inputs[0].rows[0], kasbon_amount: '200000' }] };
    const duplicateReview = await validateManualTransactions(actor, duplicateInput);
    assert.equal(duplicateReview.rows[0].default_decision, 'insert');
    for (const [index, item] of createdKasbons.entries()) {
      await releaseKasbon(actor, item.id, { amount: index ? '600000' : '0', reference_no: 'SAMA', realized_at: '2026-10-02', expected_version: 1, reason: 'Realisasi kasbon' });
    }
    const releasedList = await listKasbons(actor, { page: 1, limit: 50 });
    assert.equal(releasedList.rows.filter((item) => item.reference_no === 'SAMA').length, 2);
    assert.ok(releasedList.rows.some((item) => item.realized_amount === '0.00' && item.realized_at));
    const target = await db.transactions.findByPk(created[0].inserted_transaction_ids[0]);
    const revisions = await db.transaction_revisions.findAll({ where: { transaction_id: target.id } });
    const { deleteResetTargets } = await import('../src/features/explorer/transactionReset.repository.js');
    await sequelize.transaction((transaction) => deleteResetTargets({ transactions: [target], revisions, batches: [], rows: [] }, transaction));
    assert.equal(await db.kasbons.findOne({ where: { transaction_id: target.id } }), null);
    const normalInput = { ...input, rows: [{ ...input.rows[0], is_kasbon: false, kasbon_amount: '', description: 'Transaksi biasa', credit: '100' }] };
    const normal = await createTransactions(actor, createTransactionsSchema.parse(normalInput));
    await assert.rejects(editTransaction(actor, normal.inserted_transaction_ids[0], { expected_version: 1, changes: { transaction_date: '2026-10-29' }, reason: 'Koreksi tanggal' }), (error) => error.code === 'INVALID_REPORT_DATE');
    const septemberInput = { ...input, report_month: 9, rows: [{ ...input.rows[0], transaction_date: '2026-09-28', description: 'Pindah periode' }] };
    const september = await createTransactions(actor, createTransactionsSchema.parse(septemberInput));
    const freshInput = { ...input, rows: [{ ...input.rows[0], description: 'Kasbon bersamaan' }] };
    await Promise.all([
      editTransaction(actor, september.inserted_transaction_ids[0], { expected_version: 1, changes: { transaction_date: '2026-09-29' }, reason: 'Koreksi tanggal' }),
      createTransactions(actor, createTransactionsSchema.parse(freshInput)),
    ]);
    const finalList = await listKasbons(actor, { page: 1, limit: 50 });
    const octoberNumbers = finalList.rows.filter((item) => item.asal_kop === 'Madiun' && item.number.startsWith('2610')).map((item) => item.number);
    assert.equal(new Set(octoberNumbers).size, octoberNumbers.length);
    assert.ok(octoberNumbers.includes('2610001'));
  } finally {
    if (sequelize) await sequelize.close();
    await admin.query(`DROP DATABASE IF EXISTS \`${name}\``);
    await admin.end();
  }
});
