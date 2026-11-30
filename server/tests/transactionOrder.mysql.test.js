import 'dotenv/config';

import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import mysql from 'mysql2/promise';
import { DataTypes } from 'sequelize';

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
