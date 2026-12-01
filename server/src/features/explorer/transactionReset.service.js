import { createHash, randomUUID } from 'node:crypto';

import { Op, Transaction } from 'sequelize';

import { db, sequelize } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import {
  assertOriginScope,
  canAccessOrigin,
  normalizeOrigin,
  originScopeWhere,
} from '../../shared/originScope.js';
import { getSessionActor } from '../access/session.service.js';
import { collectResetTargets, deleteResetTargets } from './transactionReset.repository.js';
import { executeResetSchema, resetScopeSchema } from './transactionReset.validation.js';

export function assertResetScope(actor, scope) {
  if (actor.accessType !== 'user')
    throw new AppError('Reset hanya untuk akun login', 403, 'FORBIDDEN');
  if (!actor.permissions.includes(`transactions.reset.${scope.mode}`))
    throw new AppError(
      'Tidak memiliki permission reset untuk cakupan ini',
      403,
      'FORBIDDEN'
    );
  if (scope.mode === 'all') {
    if (actor.originScope !== null)
      throw new AppError(
        'Reset semua membutuhkan akses seluruh Asal KOP',
        403,
        'FORBIDDEN'
      );
  } else assertOriginScope(actor, scope.asal_kop);
}

function stableValue(value) {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, stableValue(value[key])])
    );
  return value;
}

function snapshot(targets) {
  const counts = {
    active_transactions: targets.transactions.filter((row) => !row.deleted_at).length,
    trashed_transactions: targets.transactions.filter((row) => row.deleted_at).length,
    transaction_revisions: targets.revisions.length,
    import_batches: targets.batches.length,
    import_rows: targets.rows.length,
    draft_batches: targets.batches.filter((batch) =>
      ['review', 'processing'].includes(batch.status)
    ).length,
  };
  const manifest = Object.fromEntries(
    Object.entries(targets).map(([key, rows]) => [
      key,
      key === 'conflicts'
        ? rows
        : [...rows].sort((left, right) => left.id.localeCompare(right.id)),
    ])
  );
  return {
    counts,
    digest: createHash('sha256')
      .update(JSON.stringify(stableValue(manifest)))
      .digest('hex'),
  };
}

export async function previewTransactionReset(actor, input) {
  const scope = resetScopeSchema.parse(input);
  assertResetScope(actor, scope);
  const targets = await sequelize.transaction(
    { isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ },
    (transaction) => collectResetTargets(scope, transaction)
  );
  const state = snapshot(targets);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
  const id = randomUUID();
  await db.access_audit_logs.create({
    id,
    event_type: 'transactions.reset.preview',
    performed_by_user_id: actor.userId,
    access_session_id: actor.accessSessionId,
    actor_label_snapshot: actor.actorLabel,
    after_data: {
      ...state,
      scope,
      state: 'preview',
      expires_at: expiresAt,
      conflicts: targets.conflicts,
    },
    created_at: now,
  });
  return {
    preview_id: id,
    scope,
    counts: state.counts,
    conflicts: targets.conflicts,
    expires_at: expiresAt,
  };
}

export async function executeTransactionReset(actor, input, requestId) {
  const { preview_id: id } = executeResetSchema.parse(input);
  const record = await db.access_audit_logs.findByPk(id, { raw: true });
  if (
    !record ||
    !record.event_type.startsWith('transactions.reset.') ||
    record.performed_by_user_id !== actor.userId ||
    record.access_session_id !== actor.accessSessionId
  )
    throw new AppError('Preview reset tidak ditemukan', 404, 'RESET_PREVIEW_NOT_FOUND');
  const previous = record.after_data;
  assertResetScope(actor, previous.scope);
  if (previous.state === 'succeeded') return previous.result;
  if (previous.state !== 'preview' || Date.parse(previous.expires_at) <= Date.now())
    throw new AppError(
      'Preview sudah dipakai atau kedaluwarsa. Periksa catatan atau buat preview baru.',
      409,
      'RESET_PREVIEW_EXPIRED'
    );
  if (previous.conflicts.length)
    throw new AppError(
      'Selesaikan konflik sebelum menjalankan reset',
      409,
      'RESET_CONFLICT'
    );
  const started = { ...previous, state: 'started', started_at: new Date().toISOString() };
  const [claimed] = await db.access_audit_logs.update(
    {
      event_type: 'transactions.reset.started',
      after_data: started,
      request_id: requestId,
    },
    { where: { id, event_type: 'transactions.reset.preview' } }
  );
  if (claimed !== 1)
    throw new AppError(
      'Reset sedang berjalan. Periksa catatan pelaksanaan.',
      409,
      'RESET_IN_PROGRESS'
    );

  let workTransaction;
  try {
    return await sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ },
      async (transaction) => {
        workTransaction = transaction;
        const session = await db.access_sessions.findByPk(actor.accessSessionId, { transaction, lock: transaction.LOCK.UPDATE });
        const currentActor = await getSessionActor(session, false, transaction);
        if (!currentActor || currentActor.userId !== actor.userId)
          throw new AppError('Sesi tidak berlaku lagi.', 403, 'FORBIDDEN');
        assertResetScope(currentActor, previous.scope);
        const targets = await collectResetTargets(previous.scope, transaction, true);
        const current = snapshot(targets);
        if (targets.conflicts.length || current.digest !== previous.digest)
          throw new AppError(
            'Data berubah sejak preview. Buat preview terbaru.',
            409,
            'RESET_PREVIEW_CHANGED'
          );
        await deleteResetTargets(targets, transaction);
        const result = {
          audit_id: id,
          state: 'succeeded',
          scope: previous.scope,
          deleted_counts: current.counts,
        };
        const [updated] = await db.access_audit_logs.update(
          {
            event_type: 'transactions.reset.succeeded',
            after_data: {
              ...started,
              state: 'succeeded',
              finished_at: new Date().toISOString(),
              result,
            },
          },
          { where: { id, event_type: 'transactions.reset.started' }, transaction }
        );
        if (updated !== 1) throw new Error('Reset audit update failed');
        return result;
      }
    );
  } catch (error) {
    if (workTransaction?.finished === 'rollback') {
      try {
        await db.access_audit_logs.update(
          {
            event_type: 'transactions.reset.failed',
            after_data: {
              ...started,
              state: 'failed',
              finished_at: new Date().toISOString(),
              error_code: error instanceof AppError ? error.code : 'RESET_FAILED',
            },
          },
          { where: { id, event_type: 'transactions.reset.started' } }
        );
      } catch {
        // A durable started record leaves an unknown outcome visible if final audit writing fails.
      }
    }
    if (['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(error.original?.code))
      throw new AppError(
        'Data sedang digunakan proses lain. Buat preview baru setelah proses selesai.',
        409,
        'RESET_BUSY'
      );
    throw error;
  }
}

export async function getTransactionResetAudit(actor, query) {
  if (
    actor.accessType !== 'user' ||
    !actor.permissions.includes('audit.view') ||
    !['all', 'origin', 'period'].some((mode) =>
      actor.permissions.includes(`transactions.reset.${mode}`)
    )
  )
    throw new AppError('Tidak memiliki permission catatan reset', 403, 'FORBIDDEN');
  const where = {
    event_type: {
      [Op.in]: [
        'transactions.reset.started',
        'transactions.reset.succeeded',
        'transactions.reset.failed',
      ],
    },
  };
  if (actor.originScope !== null) {
    where[Op.and] = [
      sequelize.where(sequelize.json('after_data.scope.mode'), { [Op.ne]: 'all' }),
      sequelize.where(
        sequelize.cast(
          sequelize.fn(
            'LOWER',
            sequelize.fn('TRIM', sequelize.json('after_data.scope.asal_kop'))
          ),
          'BINARY'
        ),
        { [Op.in]: actor.originScope.map(normalizeOrigin) }
      ),
    ];
  }
  const { rows, count } = await db.access_audit_logs.findAndCountAll({
    where,
    order: [
      ['created_at', 'DESC'],
      ['id', 'ASC'],
    ],
    limit: query.limit,
    offset: (query.page - 1) * query.limit,
    attributes: ['id', 'actor_label_snapshot', 'created_at', 'after_data', 'request_id'],
    raw: true,
  });
  return {
    rows: rows.map((row) => ({
      id: row.id,
      actor: row.actor_label_snapshot,
      created_at: row.created_at,
      request_id: row.request_id,
      scope: row.after_data.scope,
      state: row.after_data.state,
      counts: row.after_data.result?.deleted_counts ?? row.after_data.counts,
      started_at: row.after_data.started_at,
      finished_at: row.after_data.finished_at,
      error_code: row.after_data.error_code,
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total: count,
      total_pages: Math.ceil(count / query.limit),
    },
  };
}

export async function getTransactionResetOptions(actor) {
  if (
    actor.accessType !== 'user' ||
    !['all', 'origin', 'period'].some((mode) =>
      actor.permissions.includes(`transactions.reset.${mode}`)
    )
  )
    throw new AppError('Tidak memiliki permission reset', 403, 'FORBIDDEN');
  const masters = await db.kop_origin_masters.findAll({
    attributes: ['name'],
    order: [['name', 'ASC']],
    raw: true,
  });
  const batches = await db.import_batches.findAll({
    attributes: ['asal_kop', 'report_id', 'validation_summary'],
    raw: true,
  });
  const origins = new Set([
    ...masters.map((row) => row.name),
    ...batches.map((row) => row.asal_kop),
  ]);
  const records = await db.transactions.findAll({
    where: originScopeWhere(actor),
    attributes: ['asal_kop', 'report_id'],
    group: ['asal_kop', 'report_id'],
    raw: true,
  });
  records.forEach((row) => origins.add(row.asal_kop));
  const visibleBatches = batches.filter((row) => canAccessOrigin(actor, row.asal_kop));
  const visibleReportIds = new Set(
    [...records, ...visibleBatches].map((row) => row.report_id)
  );
  const reports = await db.reports.findAll({
    attributes: ['id', 'year', 'month'],
    raw: true,
  });
  const periods = new Map();
  for (const report of reports) {
    if (actor.originScope === null || visibleReportIds.has(report.id))
      periods.set(`${report.year}-${report.month}`, {
        year: report.year,
        month: report.month,
      });
  }
  for (const batch of visibleBatches) {
    const year = Number(batch.validation_summary?.report_year);
    const month = Number(batch.validation_summary?.report_month);
    if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12)
      periods.set(`${year}-${month}`, { year, month });
  }
  return {
    origins: [...origins]
      .filter((origin) => origin?.trim() && canAccessOrigin(actor, origin))
      .sort(),
    reports: [...periods.values()].sort(
      (left, right) => right.year - left.year || right.month - left.month
    ),
  };
}
