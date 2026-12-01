import { randomUUID } from 'node:crypto';

import { Op } from 'sequelize';

import { db, sequelize } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import { canAccessOrigin, normalizeOrigin, originScopeWhere } from '../../shared/originScope.js';
import { snapshotTransaction } from '../explorer/transactionEdit.service.js';
import { allocateAppendPosition } from '../explorer/transactionPosition.service.js';
import { matchesMasterSnapshot, normalizeMasterName, snapshotMaster } from '../masters/masters.helper.js';
import { assessTransactionRollback } from './imports.rollbackPolicy.js';

const MAX_ROLLBACK_ROWS = 2000;
const RESTORABLE_TRANSACTION_FIELDS = [
  'transaction_date',
  'period',
  'pic_name',
  'department_id',
  'department_name_snapshot',
  'account_id',
  'account_code_snapshot',
  'account_name_snapshot',
  'description',
  'reference_no',
  'depo_cabang',
  'asal_kop',
  'debit',
  'credit',
  'reported_balance',
  'current_fingerprint',
  'revision_fingerprint',
  'deleted_at',
];
const MASTER_MODELS = {
  account: 'accounts',
  department: 'departments',
  pic_mapping: 'pic_mappings',
  depo_cabang: 'depo_cabang_masters',
};
const MASTER_RESTORE_FIELDS = {
  account: ['name', 'is_active'],
  department: ['name', 'normalized_name', 'is_active'],
  pic_mapping: ['name', 'normalized_name', 'is_active'],
  depo_cabang: ['name', 'normalized_name', 'aliases', 'is_active'],
};

function masterSnapshotType(type) {
  return type === 'account'
    ? 'accounts'
    : type === 'department'
      ? 'departments'
      : type === 'depo_cabang'
        ? 'depo-cabang'
        : 'pic-mappings';
}

async function evaluateMaster(revision, transaction, projected = {}) {
  const modelName = MASTER_MODELS[revision.entity_type];
  if (!modelName || !['create', 'update'].includes(revision.action))
    return { state: 'blocked', reason: 'Jenis perubahan master tidak didukung' };
  const record = await db[modelName].findByPk(revision.entity_id, {
    transaction,
    lock: transaction?.LOCK?.UPDATE,
  });
  if (!record || record.version !== revision.version)
    return { state: 'blocked', reason: 'Master telah diedit atau tidak ditemukan' };
  const after = snapshotMaster(masterSnapshotType(revision.entity_type), record);
  if (!matchesMasterSnapshot(revision.entity_type, after, revision.after_data))
    return { state: 'blocked', reason: 'Isi master berbeda dari snapshot import' };
  if (revision.action === 'create' && !record.is_active)
    return { state: 'blocked', reason: 'Master sudah nonaktif' };
  if (revision.action === 'update' && !revision.before_data)
    return { state: 'blocked', reason: 'Snapshot master lama tidak ada' };
  // Preview projects safe inserts being soft-deleted and safe imported PICs being deactivated.
  // Commit recomputes against actual locked DB state; preview is never authoritative.
  const excludedTransactions = projected.deletedTransactionIds || [];
  const transactionScope = {
    deleted_at: null,
    ...(excludedTransactions.length ? { id: { [Op.notIn]: excludedTransactions } } : {}),
  };
  const excludedPics = projected.deactivatedPicIds || [];
  if (revision.entity_type === 'account') {
    if (
      await db.transactions.count({
        where: { ...transactionScope, account_id: record.id },
        transaction,
      })
    )
      return { state: 'blocked', reason: 'Master digunakan transaksi aktif' };
  } else if (revision.entity_type === 'department') {
    if (
      (await db.transactions.count({
        where: { ...transactionScope, department_id: record.id },
        transaction,
      })) ||
      (await db.pic_mappings.count({
        where: {
          department_id: record.id,
          is_active: true,
          ...(excludedPics.length ? { id: { [Op.notIn]: excludedPics } } : {}),
        },
        transaction,
      }))
    ) {
      return { state: 'blocked', reason: 'Divisi memiliki transaksi atau PIC aktif' };
    }
  } else if (revision.entity_type === 'depo_cabang') {
    if (
      await db.transactions.count({
        where: { ...transactionScope, depo_cabang: record.name },
        transaction,
      })
    )
      return { state: 'blocked', reason: 'Departemen digunakan transaksi aktif' };
  } else if (
    (await db.transactions.findAll({
      where: {
        ...transactionScope,
        department_id: record.department_id,
        pic_name: { [Op.ne]: null },
      },
      attributes: ['pic_name'],
      transaction,
      ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}),
    })).some((row) => normalizeMasterName(row.pic_name) === normalizeMasterName(record.name))
  ) {
    return { state: 'blocked', reason: 'PIC berpotensi masih digunakan transaksi aktif' };
  }
  if (revision.action === 'update' && revision.entity_type === 'department') {
    const collision = await db.departments.findOne({
      where: {
        normalized_name: normalizeMasterName(revision.before_data.name),
        id: { [Op.ne]: record.id },
      },
      transaction,
    });
    if (collision)
      return {
        state: 'blocked',
        reason: 'Nama lama divisi kini digunakan master lain',
      };
  }
  return {
    state: 'safe',
    operation: revision.action === 'create' ? 'deactivate' : 'restore_previous',
  };
}

async function loadRollback(actor, id, transaction) {
  if (actor.accessType !== 'user' || actor.scopeType !== 'all')
    throw new AppError('Rollback hanya tersedia untuk akun pengelola', 403, 'FORBIDDEN');
  const batch = await db.import_batches.findByPk(id, {
    transaction,
    lock: transaction?.LOCK?.UPDATE,
  });
  if (!batch) throw new AppError('Batch tidak ditemukan', 404, 'IMPORT_NOT_FOUND');
  if (!canAccessOrigin(actor, batch.asal_kop))
    throw new AppError('Batch tidak ditemukan', 404, 'IMPORT_NOT_FOUND');
  if (!['committed', 'partially_rolled_back'].includes(batch.status))
    throw new AppError(
      'Batch bukan import aktif yang bisa dibatalkan',
      409,
      'IMPORT_ROLLBACK_UNAVAILABLE'
    );
  const report = await db.reports.findByPk(batch.report_id, {
    transaction,
    lock: transaction?.LOCK?.UPDATE,
  });
  if (!report) throw new AppError('Laporan batch tidak ditemukan', 409, 'REPORT_NOT_FOUND');
  const rows = await db.import_rows.findAll({
    where: { import_batch_id: id },
    transaction,
    order: [['row_number', 'ASC']],
    lock: transaction?.LOCK?.UPDATE,
  });
  if (rows.length > MAX_ROLLBACK_ROWS)
    throw new AppError(
      'Batch lebih dari 2.000 baris memerlukan rollback khusus',
      422,
      'ROLLBACK_BATCH_TOO_LARGE'
    );
  const revisions = await db.transaction_revisions.findAll({
    where: { import_row_id: { [Op.in]: rows.map((row) => row.id) }, source: 'import' },
    transaction,
  });
  const revisionByRow = new Map(revisions.map((rev) => [rev.import_row_id, rev]));
  const transactionIds = rows.map((row) => row.transaction_id).filter(Boolean);
  const records = transactionIds.length
    ? await db.transactions.findAll({
        where: { id: { [Op.in]: transactionIds } },
        transaction,
        lock: transaction?.LOCK?.UPDATE,
      })
    : [];
  const recordById = new Map(records.map((record) => [record.id, record]));
  const affectedCount = new Map();
  for (const row of rows) {
    if (
      ['insert', 'insert_as_new', 'overwrite'].includes(row.decision) &&
      row.transaction_id &&
      row.rollback_state !== 'reverted'
    ) {
      affectedCount.set(
        row.transaction_id,
        (affectedCount.get(row.transaction_id) || 0) + 1
      );
    }
  }
  const decisions = rows.map((row) => {
    let verdict = assessTransactionRollback(
      row,
      recordById.get(row.transaction_id),
      revisionByRow.get(row.id)
    );
    const record = recordById.get(row.transaction_id);
    const revision = revisionByRow.get(row.id);
    if (
      verdict.state === 'safe' &&
      (!canAccessOrigin(actor, record.asal_kop) ||
        (revision.before_data && !canAccessOrigin(actor, revision.before_data.asal_kop)))
    )
      verdict = { state: 'blocked', reason: 'Transaksi berada di luar cakupan Asal KOP' };
    if (verdict.state === 'safe' && affectedCount.get(row.transaction_id) > 1)
      verdict = {
        state: 'blocked',
        reason: 'Beberapa baris batch mengubah transaksi yang sama',
      };
    return {
      row,
      revision,
      record,
      verdict,
    };
  });
  const masters = await db.master_revisions.findAll({
    where: { import_batch_id: id, source: 'import' },
    order: [
      ['created_at', 'DESC'],
      ['id', 'DESC'],
    ],
    transaction,
  });
  const compensated = masters.length
    ? await db.master_revisions.findAll({
        where: { compensates_revision_id: { [Op.in]: masters.map((x) => x.id) } },
        attributes: ['compensates_revision_id'],
        transaction,
      })
    : [];
  const compensatedIds = new Set(compensated.map((item) => item.compensates_revision_id));
  return { batch, report, decisions, masters, compensatedIds };
}

export async function listRollbackBatches(actor) {
  if (actor.accessType !== 'user' || actor.scopeType !== 'all')
    throw new AppError('Tidak memiliki akses rollback', 403, 'FORBIDDEN');
  const records = await db.import_batches.findAll({
    where: {
      status: { [Op.in]: ['committed', 'partially_rolled_back', 'rolled_back'] },
      ...originScopeWhere(actor, 'import_batches'),
    },
    order: [['committed_at', 'DESC']],
    limit: 60,
    attributes: [
      'id',
      'filename',
      'status',
      'committed_at',
      'inserted_count',
      'updated_count',
      'rollback_revision',
      'rollback_summary',
      'report_id',
    ],
  });
  return records.map((item) => item.get({ plain: true }));
}

export async function previewImportRollback(actor, id) {
  const data = await loadRollback(actor, id);
  const items = data.decisions.map(({ row, verdict }) => ({
    id: row.id,
    row_number: row.row_number,
    decision: row.decision,
    transaction_id: row.transaction_id,
    state: verdict.state,
    operation: verdict.operation || null,
    reason: verdict.reason || null,
  }));
  const deletedTransactionIds = data.decisions
    .filter(
      ({ verdict }) => verdict.state === 'safe' && verdict.operation === 'soft_delete'
    )
    .map(({ record }) => record.id);
  const deactivatedPicIds = [];
  const masterItems = [];
  const priority = { pic_mapping: 0, account: 1, depo_cabang: 1, department: 2 };
  for (const revision of [...data.masters].sort(
    (a, b) => priority[a.entity_type] - priority[b.entity_type]
  )) {
    const verdict = data.compensatedIds.has(revision.id)
      ? { state: 'reverted' }
      : actor.originScope !== null
        ? {
            state: 'blocked',
            reason: 'Perubahan master bersama memerlukan cakupan Semua Asal KOP',
          }
        : await evaluateMaster(revision, undefined, {
            deletedTransactionIds,
            deactivatedPicIds,
          });
    if (
      revision.entity_type === 'pic_mapping' &&
      revision.action === 'create' &&
      verdict.state === 'safe'
    )
      deactivatedPicIds.push(revision.entity_id);
    masterItems.push({
      id: revision.id,
      type: revision.entity_type,
      name: revision.after_data?.name || revision.after_data?.code || 'Master',
      ...verdict,
    });
  }
  return {
    id,
    batch_id: id,
    filename: data.batch.filename,
    status: data.batch.status,
    rollback_revision: data.batch.rollback_revision,
    rows: items,
    masters: masterItems,
    items: [
      ...items.map((x) => ({ entity_type: 'transaction', ...x })),
      ...masterItems.map((x) => ({ entity_type: 'master', ...x })),
    ],
    safe_count:
      items.filter((x) => x.state === 'safe').length +
      masterItems.filter((x) => x.state === 'safe').length,
    blocked_count:
      items.filter((x) => x.state === 'blocked').length +
      masterItems.filter((x) => x.state === 'blocked').length,
    not_applicable_count: items.filter((x) => x.state === 'not_applicable').length,
    summary: {
      safe_transactions: items.filter((x) => x.state === 'safe').length,
      blocked_transactions: items.filter((x) => x.state === 'blocked').length,
      safe_masters: masterItems.filter((x) => x.state === 'safe').length,
      blocked_masters: masterItems.filter((x) => x.state === 'blocked').length,
    },
  };
}

export async function rollbackImportBatch(actor, id, input) {
  return sequelize.transaction(async (transaction) => {
    const data = await loadRollback(actor, id, transaction);
    if (data.batch.rollback_revision !== input.expected_rollback_revision)
      throw new AppError(
        'Preview sudah berubah; buka ulang sebelum rollback',
        409,
        'ROLLBACK_VERSION_CONFLICT'
      );
    const now = new Date();
    let revertedRows = 0;
    const conflicts = [];
    for (const item of data.decisions) {
      const { row, record, revision, verdict } = item;
      if (verdict.state === 'reverted' || verdict.state === 'not_applicable') continue;
      if (verdict.state === 'blocked') {
        await row.update({ rollback_state: 'blocked' }, { transaction });
        conflicts.push({ row_number: row.row_number, reason: verdict.reason });
        continue;
      }
      const before = snapshotTransaction(record);
      const restore =
        verdict.operation === 'restore_previous'
          ? Object.fromEntries(
              RESTORABLE_TRANSACTION_FIELDS.map((field) => [
                field,
                revision.before_data[field] ?? null,
              ])
            )
          : { deleted_at: now };
      if (verdict.operation === 'restore_previous' &&
          (record.transaction_date !== restore.transaction_date || normalizeOrigin(record.asal_kop) !== normalizeOrigin(restore.asal_kop))) {
        restore.ledger_position = await allocateAppendPosition({ report_id: record.report_id, asal_kop: restore.asal_kop, transaction_date: restore.transaction_date }, transaction);
      }
      await record.update(
        { ...restore, version: record.version + 1, updated_at: now },
        { transaction }
      );
      const after = snapshotTransaction(record);
      await db.transaction_revisions.create(
        {
          id: randomUUID(),
          transaction_id: record.id,
          version: after.version,
          action: 'rollback',
          source: 'rollback',
          before_data: before,
          after_data: after,
          previous_fingerprint: before.current_fingerprint,
          new_fingerprint: after.current_fingerprint,
          import_row_id: row.id,
          access_session_id: actor.accessSessionId,
          actor_label_snapshot: actor.actorLabel,
          compensates_revision_id: revision.id,
          reason: input.reason,
          created_at: now,
        },
        { transaction }
      );
      await row.update({ rollback_state: 'reverted' }, { transaction });
      revertedRows++;
    }
    let revertedMasters = 0;
    const orderedMasters = [...data.masters].sort((a, b) => {
      const priority = { pic_mapping: 0, account: 1, depo_cabang: 1, department: 2 };
      return priority[a.entity_type] - priority[b.entity_type];
    });
    for (const revision of orderedMasters) {
      if (data.compensatedIds.has(revision.id)) continue;
      if (actor.originScope !== null) {
        conflicts.push({
          master_id: revision.entity_id,
          reason: 'Perubahan master bersama memerlukan cakupan Semua Asal KOP',
        });
        continue;
      }
      const verdict = await evaluateMaster(revision, transaction);
      if (verdict.state !== 'safe') {
        conflicts.push({ master_id: revision.entity_id, reason: verdict.reason });
        continue;
      }
      const type = revision.entity_type;
      const modelName = MASTER_MODELS[type];
      const record = await db[modelName].findByPk(revision.entity_id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const before = snapshotMaster(masterSnapshotType(type), record);
      const payload =
        verdict.operation === 'deactivate'
          ? { is_active: false }
          : Object.fromEntries(
              MASTER_RESTORE_FIELDS[type].map((key) => [key, revision.before_data[key]])
            );
      await record.update(
        { ...payload, version: record.version + 1, updated_at: now },
        { transaction }
      );
      const after = snapshotMaster(masterSnapshotType(type), record);
      await db.master_revisions.create(
        {
          id: randomUUID(),
          entity_type: type,
          entity_id: record.id,
          version: after.version,
          action: 'rollback',
          source: 'rollback',
          before_data: before,
          after_data: after,
          import_batch_id: id,
          access_session_id: actor.accessSessionId,
          actor_label_snapshot: actor.actorLabel,
          compensates_revision_id: revision.id,
          reason: input.reason,
          created_at: now,
        },
        { transaction }
      );
      revertedMasters++;
    }
    const remaining =
      data.decisions.filter(
        ({ verdict }) => verdict.state !== 'not_applicable' && verdict.state !== 'reverted'
      ).length - revertedRows;
    const masterRemaining =
      data.masters.length - data.compensatedIds.size - revertedMasters;
    const complete = remaining === 0 && masterRemaining === 0 && conflicts.length === 0;
    if (
      !revertedRows &&
      !revertedMasters &&
      (data.batch.status === 'partially_rolled_back' || !conflicts.length)
    )
      throw new AppError(
        'Tidak ada perubahan aman baru untuk dibatalkan',
        409,
        'ROLLBACK_NO_CHANGES'
      );
    const summary = {
      reverted_transactions: revertedRows,
      reverted_masters: revertedMasters,
      blocked: conflicts,
      previous: data.batch.rollback_summary || null,
    };
    await data.batch.update(
      {
        status: complete ? 'rolled_back' : 'partially_rolled_back',
        rollback_revision: data.batch.rollback_revision + 1,
        rollback_session_id: actor.accessSessionId,
        rollback_summary: summary,
        rolled_back_at: complete ? now : null,
        updated_at: now,
      },
      { transaction }
    );
    return {
      id,
      status: complete ? 'rolled_back' : 'partially_rolled_back',
      rollback_revision: data.batch.rollback_revision,
      summary,
    };
  });
}
