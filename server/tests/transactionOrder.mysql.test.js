import 'dotenv/config';

import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import mysql from 'mysql2/promise';
import { DataTypes } from 'sequelize';

test('migration preserves legacy Excel ordering and assigns later inserts a higher sequence', {
  skip: process.env.RUN_ORDER_MYSQL_TESTS !== '1', timeout: 120000,
}, async () => {
  const databaseName = `kop_${randomBytes(8).toString('hex')}_reset_test`;
  const admin = await mysql.createConnection({ host: process.env.DATABASE_HOST || '127.0.0.1',
    port: Number(process.env.DATABASE_PORT || 3306), user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD });
  let created = false;
  try {
    await admin.query(`CREATE DATABASE \`${databaseName}\``);
    created = true;
    await admin.query(`USE \`${databaseName}\``);
    await admin.query('CREATE TABLE transactions (id CHAR(36) PRIMARY KEY, transaction_date DATE NOT NULL, origin_import_batch_id CHAR(36), created_at DATETIME(3) NOT NULL)');
    await admin.query('CREATE TABLE import_batches (id CHAR(36) PRIMARY KEY, committed_at DATETIME(3))');
    await admin.query('CREATE TABLE import_rows (transaction_id CHAR(36), import_batch_id CHAR(36), `row_number` INT, decision VARCHAR(20))');
    await admin.query("INSERT INTO import_batches VALUES ('batch', '2026-04-30')");
    await admin.query("INSERT INTO transactions VALUES ('a', '2026-04-03', 'batch', '2026-04-30'), ('z', '2026-04-03', 'batch', '2026-04-30')");
    await admin.query("INSERT INTO import_rows VALUES ('a', 'batch', 5, 'insert'), ('z', 'batch', 4, 'insert')");
    const { Sequelize } = await import('sequelize');
    const connection = new Sequelize(databaseName, process.env.DATABASE_USER, process.env.DATABASE_PASSWORD, {
      dialect: 'mysql', host: process.env.DATABASE_HOST || '127.0.0.1',
      port: Number(process.env.DATABASE_PORT || 3306), logging: false,
    });
    try {
      const migration = createRequire(import.meta.url)('../src/database/migrations/20261130150000-add-transaction-ledger-sequence.cjs');
      await migration.up(connection.getQueryInterface(), DataTypes);
      await connection.query("INSERT INTO transactions (id, transaction_date, created_at) VALUES ('new', '2026-04-03', '2026-04-30')");
      const [rows] = await connection.query('SELECT id FROM transactions ORDER BY ledger_sequence');
      assert.deepEqual(rows.map((row) => row.id), ['z', 'a', 'new']);
      await connection.query('ALTER TABLE transactions MODIFY ledger_sequence BIGINT UNSIGNED NULL');
      await connection.query("INSERT INTO transactions (id, transaction_date, created_at) VALUES ('pending', '2026-04-03', '2026-04-30')");
      await migration.up(connection.getQueryInterface(), DataTypes);
      await migration.up(connection.getQueryInterface(), DataTypes);
      const [resumed] = await connection.query('SELECT id FROM transactions ORDER BY ledger_sequence');
      assert.deepEqual(resumed.map((row) => row.id), ['z', 'a', 'new', 'pending']);
    } finally { await connection.close(); }
  } finally {
    if (created) await admin.query(`DROP DATABASE \`${databaseName}\``);
    await admin.end();
  }
});

test(
  'normalized order and balances stay aligned across MySQL pages and filters',
  {
    skip: process.env.RUN_ORDER_MYSQL_TESTS !== '1',
    timeout: 120000,
  },
  async (t) => {
    const originalDatabase = process.env.DATABASE_NAME;
    const databaseName = `kop_${randomBytes(8).toString('hex')}_reset_test`;
    assert.match(databaseName, /^kop_[a-f0-9]{16}_reset_test$/);
    assert.notEqual(databaseName, originalDatabase);
    const admin = await mysql.createConnection({
      host: process.env.DATABASE_HOST || '127.0.0.1',
      port: Number(process.env.DATABASE_PORT || 3306),
      user: process.env.DATABASE_USER,
      password: process.env.DATABASE_PASSWORD,
    });
    let sequelize;
    let created = false;
    try {
      await admin.query(
        `CREATE DATABASE \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
      created = true;
      process.env.DATABASE_NAME = databaseName;
      const config = await import('../src/config/database.js');
      sequelize = config.sequelize;
      assert.equal(sequelize.config.database, databaseName);
      const { db } = config;
      const require = createRequire(import.meta.url);
      const directory = new URL('../src/database/migrations/', import.meta.url);
      for (const file of (await readdir(directory))
        .filter((name) => name.endsWith('.cjs'))
        .sort())
        await require(fileURLToPath(new URL(file, directory))).up(
          sequelize.getQueryInterface(),
          DataTypes
        );
      const { getTransactions } =
        await import('../src/features/explorer/explorer.service.js');
      const { getTransactionPosition } =
        await import('../src/features/explorer/explorer.service.js');
      const { findTransactions } =
        await import('../src/features/explorer/explorer.repository.js');
      const now = new Date('2026-04-30T08:00:00Z');
      const sessionId = randomUUID();
      const userId = randomUUID();
      const reportId = randomUUID();
      await db.users.create({
        id: userId,
        username: 'order-test',
        display_name: 'Order Test',
        password_hash: 'test-only',
        created_at: now,
        updated_at: now,
      });
      await db.access_sessions.create({
        id: sessionId,
        user_id: userId,
        access_type: 'user',
        session_token_hash: 'a'.repeat(64),
        expires_at: now,
        created_at: now,
      });
      await db.reports.create({
        id: reportId,
        year: 2026,
        month: 4,
        created_at: now,
        updated_at: now,
      });
      async function batch() {
        return db.import_batches.create({
          id: randomUUID(),
          report_id: reportId,
          filename: 'order.xlsx',
          asal_kop: 'KOP A',
          file_sha256: randomBytes(32).toString('hex'),
          file_size_bytes: '100',
          status: 'committed',
          color: '#123456',
          access_session_id: sessionId,
          actor_label_snapshot: 'Order Test',
          created_at: now,
          updated_at: now,
          committed_at: now,
        });
      }
      const source = await batch();
      async function record(number, values = {}) {
        const id = `${String(1000 - number).padStart(8, '0')}-0000-4000-8000-000000000000`;
        const fingerprint = randomBytes(32).toString('hex');
        const row = await db.transactions.create({
          id,
          report_id: reportId,
          ledger_position: String(number),
          asal_kop: 'KOP A',
          origin_import_batch_id: source.id,
          transaction_date: '2026-04-03',
          record_type: 'transaction',
          period: 'I',
          description: `source row ${number}`,
          debit: '1.00',
          credit: '0.00',
          reported_balance: null,
          initial_fingerprint: fingerprint,
          current_fingerprint: fingerprint,
          revision_fingerprint: fingerprint,
          created_at: now,
          updated_at: now,
          ...values,
        });
        if (row.origin_import_batch_id)
          await db.import_rows.create({
            id: randomUUID(),
            import_batch_id: source.id,
            row_number: number,
            row_type: row.record_type,
            raw_data: {},
            match_status: 'new',
            transaction_id: id,
            decision: 'insert',
            created_at: now,
          });
        return row;
      }
      const opening = await record(2, {
        transaction_date: '2026-03-28',
        record_type: 'opening_balance',
        debit: '1000.00',
        reported_balance: '1000.00',
      });
      const later = await record(4, {
        transaction_date: '2026-04-05',
        description: 'unique later row',
        debit: '0.00',
        credit: '100.00',
      });
      const earlier = await record(5, { debit: '200.00' });
      const sameDay = [];
      for (let number = 6; number < 30; number += 1) sameDay.push(await record(number));
      const expected = [opening, earlier, ...sameDay, later].map((row) => row.id);
      const actor = {
        accessType: 'user',
        originScope: null,
        permissions: ['explorer.view'],
      };
      const filters = {
        report_id: reportId,
        page: 1,
        limit: 20,
        sort_by: 'transaction_date',
        sort_order: 'asc',
      };

      await t.test('position uses filtered order and returns no position for hidden rows', async () => {
        assert.deepEqual(await getTransactionPosition(actor, sameDay.at(-1).id, filters), { page: 2 });
        assert.deepEqual(await getTransactionPosition(actor, sameDay.at(-1).id, { ...filters, q: 'unique later' }), { page: null });
        assert.deepEqual(await getTransactionPosition(actor, later.id, { ...filters, q: 'unique later' }), { page: 1 });
        assert.deepEqual(await getTransactionPosition({ ...actor, originScope: ['KOP B'] }, later.id, filters), { page: null });
        const share = { ...actor, accessType: 'share', sharedView: { view_config: { filters: { q: 'unique later' } } } };
        assert.deepEqual(await getTransactionPosition(share, earlier.id, filters), { page: null });
        assert.deepEqual(await getTransactionPosition(share, later.id, filters), { page: 1 });
        for (const sort_by of ['transaction_date', 'period', 'pic_name', 'description', 'reference_no', 'debit', 'credit', 'created_at']) {
          for (const sort_order of ['asc', 'desc']) {
            const all = await getTransactions(actor, { ...filters, limit: 100, sort_by, sort_order });
            const index = all.data.findIndex((row) => row.id === later.id);
            assert.deepEqual(await getTransactionPosition(actor, later.id, { ...filters, sort_by, sort_order }), { page: Math.floor(index / 20) + 1 });
          }
        }
      });

      await t.test('concurrent writers holding the report lock allocate unique ordered sequences', async () => {
        const write = (description) => sequelize.transaction(async (transaction) => {
          await db.reports.findByPk(reportId, { transaction, lock: transaction.LOCK.UPDATE });
          return db.transactions.create({ ...earlier.toJSON(), id: randomUUID(), ledger_sequence: null,
            origin_import_batch_id: null, description }, { transaction });
        });
        const [a, b] = await Promise.all([write('parallel a'), write('parallel b')]);
        assert.notEqual(String(a.ledger_sequence), String(b.ledger_sequence));
        const ordered = await getTransactions(actor, { ...filters, limit: 100 });
        const pair = ordered.data.filter((row) => [a.id, b.id].includes(row.id));
        assert.deepEqual(pair.map((row) => row.id), [a, b].sort((x, y) => BigInt(x.ledger_sequence) < BigInt(y.ledger_sequence) ? -1 : 1).map((row) => row.id));
        await db.transactions.destroy({ where: { id: [a.id, b.id] } });
      });

      await t.test(
        'same-date Excel order is honored before pagination with exact reverse sorting',
        async () => {
          const first = await getTransactions(actor, filters);
          const second = await getTransactions(actor, { ...filters, page: 2 });
          assert.equal(first.pagination.total, 27);
          assert.deepEqual(
            [...first.data, ...second.data].map((row) => row.id),
            expected
          );
          assert.equal(first.data[1].running_balance, '1200.00');
          assert.equal(second.data.at(-1).running_balance, '1124.00');
          assert.ok(first.data.every((row) => row.source_date_order_mismatch === true));
          const descending = await getTransactions(actor, {
            ...filters,
            limit: 100,
            sort_order: 'desc',
          });
          assert.deepEqual(
            descending.data.map((row) => row.id),
            [...expected].reverse()
          );
        }
      );

      await t.test(
        'filter and nominal sorting keep the same full-period balance on a transaction',
        async () => {
          const filtered = await getTransactions(actor, { ...filters, q: 'unique later' });
          assert.equal(filtered.data[0].running_balance, '1124.00');
          const nominal = await getTransactions(actor, {
            ...filters,
            sort_by: 'credit',
            sort_order: 'desc',
          });
          assert.equal(nominal.data[0].id, later.id);
          assert.equal(nominal.data[0].running_balance, '1124.00');
        }
      );

      await t.test(
        'an overwrite reference from another batch does not replace original source order',
        async () => {
          const overwrite = await batch();
          await db.import_rows.create({
            id: randomUUID(),
            import_batch_id: overwrite.id,
            row_number: 1,
            row_type: 'transaction',
            raw_data: {},
            match_status: 'exact_duplicate',
            transaction_id: sameDay.at(-1).id,
            decision: 'overwrite',
            created_at: now,
          });
          const result = await getTransactions(actor, { ...filters, limit: 100 });
          assert.deepEqual(
            result.data.map((row) => row.id),
            expected
          );
          const raw = await findTransactions(
            { report_id: reportId },
            1,
            100,
            'transaction_date',
            'asc'
          );
          assert.equal(
            Number(
              raw.rows.find((row) => row.id === sameDay.at(-1).id).get('source_row_number')
            ),
            29
          );
        }
      );

      await t.test(
        'later imports and manual entries on the same date share the SQL and balance ordering',
        async () => {
          const second = await batch();
          await second.update({ committed_at: new Date('2026-04-30T09:00:00Z') });
          const imported = await db.transactions.create({
            ...earlier.toJSON(),
            ledger_sequence: null,
            ledger_position: '30',
            id: randomUUID(),
            origin_import_batch_id: second.id,
            debit: '0.00',
            description: 'second batch row',
          });
          await db.import_rows.create({
            id: randomUUID(),
            import_batch_id: second.id,
            row_number: 1,
            row_type: 'transaction',
            raw_data: {},
            match_status: 'new',
            transaction_id: imported.id,
            decision: 'insert_as_new',
            created_at: now,
          });
          const manual = await record(40, {
            origin_import_batch_id: null,
            debit: '0.00',
            created_at: new Date('2026-04-30T10:00:00Z'),
          });
          const result = await getTransactions(actor, { ...filters, limit: 100 });
          assert.deepEqual(
            result.data.map((row) => row.id),
            [...expected.slice(0, -1), imported.id, manual.id, later.id]
          );
          assert.equal(
            result.data.find((row) => row.id === imported.id).running_balance,
            '1224.00'
          );
          assert.equal(
            result.data.find((row) => row.id === manual.id).running_balance,
            '1224.00'
          );
        }
      );

      await t.test(
        'manual records and missing source rows have stable fallback and partial shares hide markers',
        async () => {
          const manual = await record(31, {
            origin_import_batch_id: null,
            transaction_date: '2026-04-06',
          });
          const legacy = await record(32, { transaction_date: '2026-04-06' });
          await db.import_rows.destroy({ where: { transaction_id: legacy.id } });
          const first = await getTransactions(actor, { ...filters, limit: 100 });
          const second = await getTransactions(actor, { ...filters, limit: 100 });
          assert.deepEqual(
            first.data.map((row) => row.id),
            second.data.map((row) => row.id)
          );
          assert.equal(
            first.data.find((row) => row.id === manual.id).source_date_order_mismatch,
            null
          );
          assert.equal(
            first.data.find((row) => row.id === legacy.id).source_date_order_mismatch,
            null
          );
          const shared = await getTransactions(
            {
              ...actor,
              accessType: 'share',
              sharedView: { view_config: { filters: { q: 'unique later' } } },
            },
            filters
          );
          assert.equal(shared.data[0].running_balance, null);
          assert.equal(shared.data[0].source_date_order_mismatch, null);
        }
      );
    } finally {
      if (sequelize) await sequelize.close();
      assert.match(databaseName, /^kop_[a-f0-9]{16}_reset_test$/);
      assert.notEqual(databaseName, originalDatabase);
      if (created) await admin.query(`DROP DATABASE \`${databaseName}\``);
      await admin.end();
      process.env.DATABASE_NAME = originalDatabase;
    }
  }
);
