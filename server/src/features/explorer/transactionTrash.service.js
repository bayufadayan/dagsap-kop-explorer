import { randomUUID } from 'node:crypto';

import { literal, Op } from 'sequelize';

import { db, sequelize } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import { assertOriginScope, originScopeWhere } from '../../shared/originScope.js';
import { normalizeMasterName } from '../masters/masters.helper.js';
import { snapshotTransaction } from './transactionEdit.service.js';

export async function getDeletedTransactions(actor, query) {
  const where = { deleted_at: { [Op.ne]: null }, id: { [Op.notIn]: literal('(SELECT transaction_id FROM kasbons)') }, ...originScopeWhere(actor) };
  if (actor.scopeType === 'report') where.report_id = actor.scopeReportId;
  const { count, rows } = await db.transactions.findAndCountAll({
    where,
    attributes: [
      'id',
      'report_id',
      'transaction_date',
      'period',
      'record_type',
      'description',
      'debit',
      'credit',
      'reported_balance',
      'depo_cabang',
      'asal_kop',
      'version',
      'deleted_at',
      'origin_import_batch_id',
    ],
    include: [
      { model: db.reports, as: 'report', attributes: ['year', 'month'], required: false },
    ],
    order: [
      ['deleted_at', 'DESC'],
      ['id', 'ASC'],
    ],
    limit: query.limit,
    offset: (query.page - 1) * query.limit,
  });
  return {
    rows: rows.map((r) => r.get({ plain: true })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total: count,
      total_pages: Math.ceil(count / query.limit),
    },
  };
}

export async function changeTransactionDeletion(actor, id, input, action) {
  return sequelize.transaction(async (transaction) => {
    // Same lock order as edit/import: report, then transaction row.
    const identity = await db.transactions.findByPk(id, {
      attributes: ['report_id'],
      transaction,
    });
    if (
      !identity ||
      (actor.scopeType === 'report' && identity.report_id !== actor.scopeReportId)
    )
      throw new AppError('Transaksi tidak ditemukan', 404, 'TRANSACTION_NOT_FOUND');
    const report = await db.reports.findByPk(identity.report_id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!report) throw new AppError('Laporan tidak ditemukan', 404, 'REPORT_NOT_FOUND');
    const record = await db.transactions.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!record || record.report_id !== report.id)
      throw new AppError('Transaksi tidak ditemukan', 404, 'TRANSACTION_NOT_FOUND');
    const kasbon = await db.kasbons.findOne({ where: { transaction_id: record.id }, transaction, lock: transaction.LOCK.UPDATE });
    if (kasbon && action === 'restore')
      throw new AppError('Kasbon yang dihapus tidak dapat dipulihkan.', 422, 'KASBON_RESTORE_FORBIDDEN');
    assertOriginScope(actor, record.asal_kop);
    if (record.version !== input.expected_version)
      throw new AppError(
        'Versi transaksi berubah. Muat ulang sebelum melanjutkan.',
        409,
        'TRANSACTION_VERSION_CONFLICT'
      );
    if (action === 'soft_delete' && record.deleted_at)
      throw new AppError(
        'Transaksi sudah berada di Trash',
        409,
        'TRANSACTION_ALREADY_DELETED'
      );
    if (action === 'restore' && !record.deleted_at)
      throw new AppError('Transaksi sudah aktif', 409, 'TRANSACTION_ALREADY_ACTIVE');
    if (action === 'restore' && record.record_type === 'transaction') {
      const [account, department] = await Promise.all([
        db.accounts.findByPk(record.account_id, { transaction }),
        db.departments.findByPk(record.department_id, { transaction }),
      ]);
      if (!account?.is_active || !department?.is_active)
        throw new AppError(
          'Akun atau divisi transaksi sudah nonaktif. Pulihkan master dahulu.',
          409,
          'RESTORE_MASTER_INACTIVE'
        );
      if (record.pic_name) {
        const pic = await db.pic_mappings.findOne({
          where: {
            department_id: department.id,
            normalized_name: normalizeMasterName(record.pic_name),
            is_active: true,
          },
          transaction,
        });
        if (!pic)
          throw new AppError(
            'PIC transaksi belum aktif pada divisi tersebut. Pulihkan master dahulu.',
            409,
            'RESTORE_PIC_INACTIVE'
          );
      }
    }
    if (action === 'restore' && record.record_type === 'opening_balance') {
      const active = await db.transactions.findOne({
        where: {
          report_id: report.id,
          asal_kop: record.asal_kop,
          origin_import_batch_id: record.origin_import_batch_id,
          record_type: 'opening_balance',
          deleted_at: null,
        },
        transaction,
      });
      if (active)
        throw new AppError(
          'Laporan sudah memiliki saldo awal aktif',
          409,
          'OPENING_BALANCE_ALREADY_ACTIVE'
        );
    }
    const before = snapshotTransaction(record);
    const now = new Date();
    if (kasbon) await kasbon.update({ deleted_at: now, updated_at: now }, { transaction });
    await record.update(
      {
        deleted_at: action === 'soft_delete' ? now : null,
        version: record.version + 1,
        updated_at: now,
      },
      { transaction }
    );
    const after = snapshotTransaction(record);
    await db.transaction_revisions.create(
      {
        id: randomUUID(),
        transaction_id: id,
        version: after.version,
        action,
        source: 'web',
        before_data: before,
        after_data: after,
        previous_fingerprint: before.current_fingerprint,
        new_fingerprint: after.current_fingerprint,
        access_session_id: actor.accessSessionId,
        actor_label_snapshot: actor.actorLabel,
        reason: input.reason,
        created_at: now,
      },
      { transaction }
    );
    return { id, version: after.version, deleted: Boolean(after.deleted_at), is_kasbon: Boolean(kasbon) };
  });
}
