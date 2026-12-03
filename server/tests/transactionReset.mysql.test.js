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
  'reset integration on an isolated migrated MySQL database',
  {
    skip: process.env.RUN_RESET_MYSQL_TESTS !== '1',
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
    let createdDatabase = false;
    try {
      await admin.query(
        `CREATE DATABASE \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
      createdDatabase = true;
      process.env.DATABASE_NAME = databaseName;
      const config = await import('../src/config/database.js');
      sequelize = config.sequelize;
      const { db } = config;
      assert.equal(sequelize.config.database, databaseName);
      const require = createRequire(import.meta.url);
      const migrationDirectory = new URL('../src/database/migrations/', import.meta.url);
      for (const file of (await readdir(migrationDirectory))
        .filter((name) => name.endsWith('.cjs'))
        .sort())
        await require(fileURLToPath(new URL(file, migrationDirectory))).up(
          sequelize.getQueryInterface(),
          DataTypes
        );

      const service = await import('../src/features/explorer/transactionReset.service.js');
      const { collectResetTargets } =
        await import('../src/features/explorer/transactionReset.repository.js');
      const now = new Date();
      const userId = randomUUID();
      const sessionId = randomUUID();
      await db.users.create({
        id: userId,
        username: 'reset-test',
        display_name: 'Reset Test',
        password_hash: 'test-only',
        created_at: now,
        updated_at: now,
      });
      await db.access_sessions.create({
        id: sessionId,
        user_id: userId,
        access_type: 'user',
        session_token_hash: 'a'.repeat(64),
        expires_at: new Date(Date.now() + 3600000),
        created_at: now,
      });
      const actor = {
        userId,
        accessSessionId: sessionId,
        actorLabel: 'Reset Test',
        accessType: 'user',
        originScope: null,
        permissions: [
          'transactions.reset.all',
          'transactions.reset.origin',
          'transactions.reset.period',
          'audit.view',
        ],
      };
      for (const code of actor.permissions) {
        const permission = await db.permissions.create({ id: randomUUID(), code, name: code, can_assign_to_share: false, created_at: now });
        await db.user_permissions.create({ id: randomUUID(), user_id: userId, permission_id: permission.id, created_at: now });
      }
      const account = await db.accounts.create({
        id: randomUUID(),
        code: 'RESET-TEST',
        name: 'Master retained',
        created_at: now,
        updated_at: now,
      });
      const april = await db.reports.create({
        id: randomUUID(),
        year: 2026,
        month: 4,
        created_at: now,
        updated_at: now,
      });
      const may = await db.reports.create({
        id: randomUUID(),
        year: 2026,
        month: 5,
        created_at: now,
        updated_at: now,
      });

      async function batch(origin, report, status = 'committed', extra = {}) {
        return db.import_batches.create({
          id: randomUUID(),
          report_id: report?.id ?? null,
          filename: 'same-file.xlsx',
          asal_kop: origin,
          file_sha256: 'b'.repeat(64),
          file_size_bytes: '100',
          status,
          color: '#123456',
          access_session_id: sessionId,
          actor_label_snapshot: 'Reset Test',
          created_at: now,
          updated_at: now,
          ...extra,
        });
      }
      async function record(origin, report, source, type = 'transaction') {
        const fingerprint = randomBytes(32).toString('hex');
        return db.transactions.create({
          id: randomUUID(),
          report_id: report.id,
          ledger_position: '1',
          asal_kop: origin,
          origin_import_batch_id: source?.id ?? null,
          transaction_date: type === 'opening_balance' ? '2026-03-28' : '2026-04-01',
          record_type: type,
          period: 'I',
          description: 'Reset fixture',
          debit: '10.00',
          credit: '0.00',
          reported_balance: '100.00',
          initial_fingerprint: fingerprint,
          current_fingerprint: fingerprint,
          revision_fingerprint: fingerprint,
          created_at: now,
          updated_at: now,
        });
      }
      async function runReset(scope) {
        const preview = await service.previewTransactionReset(actor, scope);
        assert.deepEqual(preview.conflicts, []);
        return service.executeTransactionReset(
          actor,
          { preview_id: preview.preview_id, confirmation: 'RESET' },
          randomUUID()
        );
      }
      const batchA = await batch('KOP A', april);
      const batchAMay = await batch('KOP A', may);
      const batchB = await batch('KOP B', april);
      const opening = await record(' kop a ', april, batchA, 'opening_balance');
      const trashed = await record('KOP A', april, batchA);
      await trashed.update({ deleted_at: now });
      await record('KOP A', may, batchAMay);
      await record('KOP B', april, batchB);
      await batch('KOP A', null, 'review', {
        validation_summary: { report_year: 2026, report_month: 4 },
      });
      const unknownDraft = await batch(null, null, 'review');
      const importRow = await db.import_rows.create({
        id: randomUUID(),
        import_batch_id: batchA.id,
        row_number: 1,
        row_type: 'opening_balance',
        raw_data: {},
        match_status: 'new',
        transaction_id: opening.id,
        decision: 'insert',
        created_at: now,
      });
      const revision = await db.transaction_revisions.create({
        id: randomUUID(),
        transaction_id: opening.id,
        version: 1,
        action: 'create',
        source: 'import',
        after_data: {},
        new_fingerprint: 'c'.repeat(64),
        import_row_id: importRow.id,
        access_session_id: sessionId,
        actor_label_snapshot: 'Reset Test',
        created_at: now,
      });
      await db.transaction_revisions.create({
        ...revision.toJSON(),
        id: randomUUID(),
        version: 2,
        action: 'rollback',
        compensates_revision_id: revision.id,
      });
      const masterRevision = await db.master_revisions.create({
        id: randomUUID(),
        entity_type: 'account',
        entity_id: account.id,
        version: 1,
        action: 'create',
        source: 'import',
        after_data: { name: 'Master retained' },
        import_batch_id: batchA.id,
        import_row_id: importRow.id,
        access_session_id: sessionId,
        actor_label_snapshot: 'Reset Test',
        created_at: now,
      });
      const externalRow = await db.import_rows.create({
        id: randomUUID(),
        import_batch_id: batchB.id,
        row_number: 1,
        row_type: 'invalid',
        raw_data: {},
        match_status: 'invalid',
        created_at: now,
      });
      const mixedMasterRevision = await db.master_revisions.create({
        ...masterRevision.toJSON(),
        id: randomUUID(),
        version: 2,
        import_row_id: externalRow.id,
      });

      await t.test(
        'period reset handles prior-month opening, trash, draft metadata and compensation FKs',
        async () => {
          const result = await runReset({
            mode: 'period',
            asal_kop: 'KOP A',
            year: 2026,
            month: 4,
          });
          assert.equal(result.deleted_counts.active_transactions, 1);
          assert.equal(result.deleted_counts.trashed_transactions, 1);
          assert.equal(result.deleted_counts.import_batches, 2);
          assert.equal(await db.transactions.count(), 2);
          const master = await masterRevision.reload();
          assert.equal(master.import_batch_id, null);
          assert.equal(master.import_row_id, null);
          assert.equal(master.after_data.name, 'Master retained');
          assert.ok(await db.accounts.findByPk(account.id));
          assert.ok(await db.users.findByPk(userId));
          const mixed = await mixedMasterRevision.reload();
          assert.equal(mixed.import_batch_id, null);
          assert.equal(mixed.import_row_id, externalRow.id);
        }
      );

      await t.test(
        'origin reset leaves other origins and unassigned drafts available',
        async () => {
          await runReset({ mode: 'origin', asal_kop: ' kop a ' });
          assert.equal(await db.transactions.count(), 1);
          assert.equal((await db.transactions.findOne()).asal_kop, 'KOP B');
          assert.ok(await db.import_batches.findByPk(unknownDraft.id));
        }
      );

      await t.test(
        'all reset removes unassigned drafts, allows the same source again, and preserves reports',
        async () => {
          await runReset({ mode: 'all' });
          assert.equal(await db.transactions.count(), 0);
          assert.equal(await db.import_batches.count(), 0);
          assert.equal(await db.reports.count(), 2);
          const again = await batch('KOP A', april);
          await record('KOP A', april, again);
          await runReset({ mode: 'all' });
        }
      );

      await t.test(
        'range locks block a concurrent draft insert even with empty import tables',
        async () => {
          const first = await sequelize.transaction();
          const second = await sequelize.transaction();
          try {
            await collectResetTargets({ mode: 'all' }, first, true);
            await sequelize.query('SET SESSION innodb_lock_wait_timeout = 1', {
              transaction: second,
            });
            await assert.rejects(
              () =>
                db.import_batches.create(
                  {
                    id: randomUUID(),
                    filename: 'concurrent.xlsx',
                    file_sha256: 'd'.repeat(64),
                    file_size_bytes: '1',
                    status: 'review',
                    color: '#123456',
                    access_session_id: sessionId,
                    actor_label_snapshot: 'Reset Test',
                    created_at: now,
                    updated_at: now,
                  },
                  { transaction: second }
                ),
              (error) => error.original?.code === 'ER_LOCK_WAIT_TIMEOUT'
            );
          } finally {
            await second.rollback();
            await first.rollback();
          }
        }
      );

      await t.test(
        'all reset includes manual active and trashed rows when no import batch exists',
        async () => {
          await record('KOP A', april, null);
          const trash = await record('KOP B', april, null);
          await trash.update({ deleted_at: now });
          const result = await runReset({ mode: 'all' });
          assert.equal(result.deleted_counts.active_transactions, 1);
          assert.equal(result.deleted_counts.trashed_transactions, 1);
          assert.equal(await db.transactions.count(), 0);
        }
      );

      await t.test(
        'real database rollback restores data when deletion fails midway',
        async () => {
          const source = await batch('KOP A', april);
          await record('KOP A', april, source);
          const preview = await service.previewTransactionReset(actor, { mode: 'all' });
          await sequelize.query(
            "CREATE TRIGGER reset_test_failure BEFORE DELETE ON transactions FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'fixture failure'"
          );
          try {
            await assert.rejects(() =>
              service.executeTransactionReset(
                actor,
                { preview_id: preview.preview_id, confirmation: 'RESET' },
                'test'
              )
            );
            assert.equal(await db.transactions.count(), 1);
            assert.equal(await db.import_batches.count(), 1);
            const audit = await db.access_audit_logs.findByPk(preview.preview_id);
            assert.equal(audit.after_data.state, 'failed');
          } finally {
            await sequelize.query('DROP TRIGGER reset_test_failure');
          }
          await runReset({ mode: 'all' });
        }
      );

      await t.test(
        'cross-batch references block an origin reset before data deletion',
        async () => {
          const source = await batch('KOP A', april);
          const transaction = await record('KOP A', april, source);
          const external = await batch('KOP B', april);
          await db.import_rows.create({
            id: randomUUID(),
            import_batch_id: external.id,
            row_number: 1,
            row_type: 'transaction',
            raw_data: {},
            match_status: 'exact_duplicate',
            matched_transaction_id: transaction.id,
            decision: 'skip',
            created_at: now,
          });
          const preview = await service.previewTransactionReset(actor, {
            mode: 'origin',
            asal_kop: 'KOP A',
          });
          assert.ok(preview.conflicts.length > 0);
          await assert.rejects(
            () =>
              service.executeTransactionReset(
                actor,
                { preview_id: preview.preview_id, confirmation: 'RESET' },
                'test'
              ),
            (error) => error.status === 409
          );
          assert.equal(await db.transactions.count(), 1);
          await runReset({ mode: 'all' });
        }
      );

      await t.test('scoped audit excludes resets for all origins', async () => {
        const result = await service.getTransactionResetAudit(
          { ...actor, originScope: ['KOP A'] },
          { page: 1, limit: 100 }
        );
        assert.ok(result.rows.length > 0);
        assert.ok(
          result.rows.every(
            (row) =>
              row.scope.mode !== 'all' &&
              row.scope.asal_kop.trim().toLowerCase() === 'kop a'
          )
        );
        const [[state]] = await sequelize.query('SELECT @@foreign_key_checks AS enabled');
        assert.equal(Number(state.enabled), 1);
      });
    } finally {
      if (sequelize) await sequelize.close();
      assert.match(databaseName, /^kop_[a-f0-9]{16}_reset_test$/);
      assert.notEqual(databaseName, originalDatabase);
      if (createdDatabase) await admin.query(`DROP DATABASE \`${databaseName}\``);
      await admin.end();
      process.env.DATABASE_NAME = originalDatabase;
    }
  }
);
