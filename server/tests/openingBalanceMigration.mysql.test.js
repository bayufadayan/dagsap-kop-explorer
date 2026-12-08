import 'dotenv/config';

import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';

import mysql from 'mysql2/promise';
import { Sequelize } from 'sequelize';

const migration = createRequire(import.meta.url)(
  '../src/database/migrations/20261111230000-opening-balance-per-file.cjs'
);

test('opening key migration enforces uniqueness and keeps data in an isolated database', {
  skip: process.env.RUN_OPENING_MYSQL_TESTS !== '1', timeout: 120000,
}, async () => {
  const host = process.env.DATABASE_HOST || '127.0.0.1';
  assert.ok(['localhost', '127.0.0.1', '::1'].includes(host), 'Database uji harus lokal');
  const name = `kop_${randomBytes(8).toString('hex')}_opening_test`;
  const options = { host, port: Number(process.env.DATABASE_PORT || 3306), user: process.env.DATABASE_USER, password: process.env.DATABASE_PASSWORD };
  const admin = await mysql.createConnection(options);
  let created = false;
  let db;
  try {
    await admin.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    created = true;
    db = new Sequelize(name, options.user, options.password, { host, port: options.port, dialect: 'mysql', logging: false });
    await db.query("CREATE TABLE transactions (id INT PRIMARY KEY, report_id CHAR(36) NOT NULL, asal_kop VARCHAR(150), origin_import_batch_id CHAR(36), record_type VARCHAR(20) NOT NULL, deleted_at DATETIME NULL, active_opening_report_id CHAR(36) GENERATED ALWAYS AS (CASE WHEN record_type = 'opening_balance' AND deleted_at IS NULL THEN RTRIM(report_id) ELSE NULL END) STORED, active_opening_asal_kop VARCHAR(150) GENERATED ALWAYS AS (CASE WHEN record_type = 'opening_balance' AND deleted_at IS NULL THEN COALESCE(asal_kop, '') ELSE NULL END) STORED, UNIQUE KEY uq_tx_active_opening_report_kop (active_opening_report_id, active_opening_asal_kop))");
    await db.query("INSERT INTO transactions (id, report_id, asal_kop, origin_import_batch_id, record_type) VALUES (1, 'report1', 'Jember', 'batch1', 'opening_balance')");
    await migration.up(db.getQueryInterface());
    const [rows] = await db.query('SELECT id, active_opening_file_key FROM transactions WHERE id = 1');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].active_opening_file_key.length, 64);
    await assert.rejects(db.query("INSERT INTO transactions (id, report_id, asal_kop, origin_import_batch_id, record_type) VALUES (2, 'report1', 'Jember', 'batch1', 'opening_balance')"));
    await db.query("INSERT INTO transactions (id, report_id, asal_kop, origin_import_batch_id, record_type) VALUES (2, 'report1', 'Jember', 'batch2', 'opening_balance')");
    await db.query('UPDATE transactions SET deleted_at = NOW() WHERE id = 1');
    await db.query("INSERT INTO transactions (id, report_id, asal_kop, origin_import_batch_id, record_type) VALUES (3, 'report1', 'Jember', 'batch1', 'opening_balance')");
    await assert.rejects(db.query('UPDATE transactions SET deleted_at = NULL WHERE id = 1'));
    await assert.rejects(migration.down(db.getQueryInterface()), /Rollback tidak dapat/);
  } finally {
    if (db) await db.close();
    if (created) await admin.query(`DROP DATABASE \`${name}\``);
    await admin.end();
  }
});
