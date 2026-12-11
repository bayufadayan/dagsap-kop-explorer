import { Op } from 'sequelize';

import { db } from '../../config/database.js';
import { normalizeOrigin, originScopeWhere } from '../../shared/originScope.js';

export async function collectResetTargets(scope, transaction, lock = false) {
  const options = { raw: true, transaction, order: [['id', 'ASC']] };
  if (lock) options.lock = transaction.LOCK.UPDATE;
  // Full primary-key ranges also protect new batches/reports during this administrative operation.
  const allBatches = await db.import_batches.findAll(options);
  const reports = await db.reports.findAll(options);
  const reportIds = reports
    .filter(
      (report) =>
        scope.mode !== 'period' ||
        (report.year === scope.year && report.month === scope.month)
    )
    .map((report) => report.id);
  const batches = allBatches.filter(
    (batch) =>
      (scope.mode === 'all' ||
        normalizeOrigin(batch.asal_kop) === normalizeOrigin(scope.asal_kop)) &&
      (scope.mode !== 'period' ||
        reportIds.includes(batch.report_id) ||
        (!batch.report_id &&
          Number(batch.validation_summary?.report_year) === scope.year &&
          Number(batch.validation_summary?.report_month) === scope.month))
  );
  const batchIds = batches.map((batch) => batch.id);
  const scopeWhere =
    scope.mode === 'all' ? {} : originScopeWhere({ originScope: [scope.asal_kop] });
  if (scope.mode === 'period') scopeWhere.report_id = { [Op.in]: reportIds };
  const candidates = await db.transactions.findAll({
    ...options,
    where:
      scope.mode === 'all'
        ? {}
        : {
            [Op.or]: [scopeWhere, { origin_import_batch_id: { [Op.in]: batchIds } }],
          },
  });
  const transactions = candidates.filter(
    (row) =>
      (scope.mode === 'all' ||
        normalizeOrigin(row.asal_kop) === normalizeOrigin(scope.asal_kop)) &&
      (scope.mode !== 'period' || reportIds.includes(row.report_id))
  );
  const transactionIds = transactions.map((row) => row.id);
  const transactionSet = new Set(transactionIds);
  const conflicts = [];
  if (candidates.some((row) => !transactionSet.has(row.id)))
    conflicts.push('Batch import terhubung ke transaksi di luar cakupan reset.');
  if (batches.some((batch) => batch.status === 'processing'))
    conflicts.push(
      'Import dalam cakupan ini masih diproses. Tunggu sampai selesai lalu ulangi preview.'
    );

  const relatedRows = await db.import_rows.findAll({
    ...options,
    where: {
      [Op.or]: [
        { import_batch_id: { [Op.in]: batchIds } },
        { transaction_id: { [Op.in]: transactionIds } },
        { matched_transaction_id: { [Op.in]: transactionIds } },
      ],
    },
  });
  const batchSet = new Set(batchIds);
  const rows = relatedRows.filter((row) => batchSet.has(row.import_batch_id));
  if (relatedRows.some((row) => !batchSet.has(row.import_batch_id)))
    conflicts.push('Transaksi dirujuk oleh import di luar cakupan reset.');
  const rowIds = rows.map((row) => row.id);
  const relatedRevisions = await db.transaction_revisions.findAll({
    ...options,
    where: {
      [Op.or]: [
        { transaction_id: { [Op.in]: transactionIds } },
        { import_row_id: { [Op.in]: rowIds } },
      ],
    },
  });
  const revisions = relatedRevisions.filter((revision) =>
    transactionSet.has(revision.transaction_id)
  );
  if (relatedRevisions.some((revision) => !transactionSet.has(revision.transaction_id)))
    conflicts.push('Baris import memiliki revisi transaksi di luar cakupan reset.');
  const revisionIds = revisions.map((revision) => revision.id);
  const compensations = await db.transaction_revisions.findAll({
    ...options,
    where: { compensates_revision_id: { [Op.in]: revisionIds } },
  });
  const revisionSet = new Set(revisionIds);
  if (compensations.some((revision) => !revisionSet.has(revision.id)))
    conflicts.push('Revisi kompensasi berada di luar cakupan reset.');
  const masterRevisions = await db.master_revisions.findAll({
    ...options,
    where: {
      [Op.or]: [
        { import_batch_id: { [Op.in]: batchIds } },
        { import_row_id: { [Op.in]: rowIds } },
      ],
    },
  });
  return { transactions, batches, rows, revisions, masterRevisions, conflicts };
}

export async function deleteResetTargets(targets, transaction) {
  const ids = (rows) => ({ id: { [Op.in]: rows.map((row) => row.id) } });
  await db.master_revisions.update(
    { import_batch_id: null },
    {
      where: { import_batch_id: { [Op.in]: targets.batches.map((row) => row.id) } },
      transaction,
    }
  );
  await db.master_revisions.update(
    { import_row_id: null },
    {
      where: { import_row_id: { [Op.in]: targets.rows.map((row) => row.id) } },
      transaction,
    }
  );
  await db.transaction_revisions.update(
    { compensates_revision_id: null },
    { where: ids(targets.revisions), transaction }
  );
  await db.transaction_revisions.destroy({ where: ids(targets.revisions), transaction });
  await db.import_rows.destroy({ where: ids(targets.rows), transaction });
  await db.kasbons.destroy({ where: { transaction_id: { [Op.in]: targets.transactions.map((row) => row.id) } }, transaction });
  await db.transactions.destroy({ where: ids(targets.transactions), transaction });
  await db.import_batches.destroy({ where: ids(targets.batches), transaction });
}
