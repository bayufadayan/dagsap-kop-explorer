import 'dotenv/config';

import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';

import mysql from 'mysql2/promise';
import { DataTypes, Sequelize } from 'sequelize';

test('position migration preserves sequence and resumes safely', {
  skip: process.env.RUN_INSERT_MYSQL_TESTS !== '1', timeout: 120000,
}, async () => {
  const name = `kop_${randomBytes(8).toString('hex')}_position_test`;
  assert.notEqual(name, process.env.DATABASE_NAME);
  const admin = await mysql.createConnection({ host: process.env.DATABASE_HOST || '127.0.0.1',
    port: Number(process.env.DATABASE_PORT || 3306), user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD });
  let created = false;
  try {
    await admin.query(`CREATE DATABASE \`${name}\``);
    created = true;
    const connection = new Sequelize(name, process.env.DATABASE_USER, process.env.DATABASE_PASSWORD, {
      dialect: 'mysql', host: process.env.DATABASE_HOST || '127.0.0.1',
      port: Number(process.env.DATABASE_PORT || 3306), logging: false,
    });
    try {
      await connection.query('CREATE TABLE transactions (id CHAR(36) PRIMARY KEY, report_id CHAR(36) NOT NULL, transaction_date DATE NOT NULL, ledger_sequence BIGINT UNSIGNED NOT NULL)');
      await connection.query("INSERT INTO transactions VALUES ('a', 'r', '2026-04-03', 12), ('b', 'r', '2026-04-03', 11)");
      const migration = createRequire(import.meta.url)('../src/database/migrations/20261130160000-add-ledger-position.cjs');
      const qi = connection.getQueryInterface();
      await qi.addColumn('transactions', 'ledger_position', { type: DataTypes.BIGINT.UNSIGNED, allowNull: true });
      await migration.up(qi, DataTypes);
      await migration.up(qi, DataTypes);
      const [rows] = await connection.query('SELECT id FROM transactions ORDER BY ledger_position, ledger_sequence');
      assert.deepEqual(rows.map((row) => row.id), ['b', 'a']);
      assert.equal((await qi.describeTable('transactions')).ledger_position.allowNull, false);
    } finally { await connection.close(); }
  } finally {
    if (created) await admin.query(`DROP DATABASE \`${name}\``);
    await admin.end();
  }
});

test('position allocation shifts active and deleted rows in the normalized origin group', {
  skip: process.env.RUN_INSERT_MYSQL_TESTS !== '1', timeout: 120000,
}, async () => {
  const name = `kop_${randomBytes(8).toString('hex')}_position_test`;
  const original = process.env.DATABASE_NAME;
  assert.notEqual(name, original);
  const admin = await mysql.createConnection({ host: process.env.DATABASE_HOST || '127.0.0.1',
    port: Number(process.env.DATABASE_PORT || 3306), user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD });
  let created = false;
  let sequelize;
  try {
    await admin.query(`CREATE DATABASE \`${name}\``);
    created = true;
    await admin.query(`USE \`${name}\``);
    await admin.query('CREATE TABLE transactions (id CHAR(36) PRIMARY KEY, report_id CHAR(36) NOT NULL, transaction_date DATE NOT NULL, asal_kop VARCHAR(150), ledger_position BIGINT UNSIGNED NOT NULL, deleted_at DATETIME NULL)');
    await admin.query("INSERT INTO transactions VALUES ('a','r','2026-04-09','Pusat',1,NULL),('trash','r','2026-04-09',' pusat ',2,NOW()),('b','r','2026-04-09','PUSAT',3,NULL),('other','r','2026-04-09','Cabang',2,NULL)");
    process.env.DATABASE_NAME = name;
    ({ sequelize } = await import('../src/config/database.js'));
    const { allocateAppendPosition, reserveInsertionPositions } = await import('../src/features/explorer/transactionPosition.service.js');
    const group = { report_id: 'r', asal_kop: 'pusat', transaction_date: '2026-04-09' };
    await sequelize.transaction(async (transaction) => {
      assert.equal(await allocateAppendPosition(group, transaction), '4');
      assert.deepEqual(await reserveInsertionPositions({ ...group, start_position: '2', count: 2 }, transaction), ['2', '3']);
    });
    const [rows] = await admin.query('SELECT id, ledger_position FROM transactions ORDER BY id');
    assert.deepEqual(rows.map((row) => [row.id, Number(row.ledger_position)]), [['a', 1], ['b', 5], ['other', 2], ['trash', 4]]);
  } finally {
    if (sequelize) await sequelize.close();
    if (original === undefined) delete process.env.DATABASE_NAME;
    else process.env.DATABASE_NAME = original;
    if (created) await admin.query(`DROP DATABASE \`${name}\``);
    await admin.end();
  }
});
