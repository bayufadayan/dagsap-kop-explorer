import { randomUUID } from 'node:crypto';

import { Op } from 'sequelize';

import { db, sequelize } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import { assertOriginScope, canAccessOrigin, normalizeOrigin } from '../../shared/originScope.js';
import { transactionFingerprint } from '../imports/imports.fingerprint.js';
import { nextKasbonNumber } from '../kasbon/kasbonNumber.js';
import { normalizeMasterName } from '../masters/masters.helper.js';
import { resolveActiveOrigin } from '../masters/originMaster.service.js';
import { getTransaction } from './explorer.service.js';
import { allocateAppendPosition } from './transactionPosition.service.js';

const FIELDS = [
  'id',
  'report_id',
  'transaction_date',
  'period',
  'record_type',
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
  'initial_fingerprint',
  'current_fingerprint',
  'revision_fingerprint',
  'fingerprint_scheme',
  'version',
  'origin_import_batch_id',
  'deleted_at',
];

export function snapshotTransaction(record) {
  const plain = record.get({ plain: true });
  return Object.fromEntries(FIELDS.map((key) => [key, plain[key] ?? null]));
}

function toFingerprintPayload(record) {
  return {
    transaction_date: record.transaction_date,
    period: record.period,
    record_type: record.record_type,
    pic_name: record.pic_name,
    department_id: record.department_id,
    account_code: record.account_code_snapshot,
    description: record.description,
    reference_no: record.reference_no,
    depo_cabang: record.depo_cabang,
    debit: record.debit,
    credit: record.credit,
  };
}

export async function editTransaction(actor, id, input) {
  return sequelize.transaction(async (transaction) => {
    // Import commits lock report first. Keep the same lock order to avoid deadlocks.
    const identity = await db.transactions.findByPk(id, {
      attributes: ['report_id'],
      transaction,
    });
    if (!identity)
      throw new AppError('Transaksi tidak ditemukan', 404, 'TRANSACTION_NOT_FOUND');
    if (actor.scopeType === 'report' && identity.report_id !== actor.scopeReportId)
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
    if (!record || record.deleted_at || record.report_id !== report.id)
      throw new AppError('Transaksi tidak ditemukan', 404, 'TRANSACTION_NOT_FOUND');
    assertOriginScope(actor, record.asal_kop);
    if (!['transaction', 'opening_balance'].includes(record.record_type))
      throw new AppError(
        'Jenis data ini belum dapat diedit',
        422,
        'TRANSACTION_EDIT_UNAVAILABLE'
      );
    if (record.version !== input.expected_version)
      throw new AppError(
        'Transaksi telah berubah. Tutup dan buka ulang detailnya.',
        409,
        'TRANSACTION_VERSION_CONFLICT'
      );

    // Partial PATCH uses the established API contract: { expected_version, changes, reason }.
    // Merge with locked DB state; never trust a browser to supply unchanged values.
    const updated = {
      transaction_date: record.transaction_date,
      period: record.period,
      pic_name: record.pic_name,
      department_id: record.department_id,
      account_id: record.account_id,
      description: record.description,
      reference_no: record.reference_no,
      depo_cabang: record.depo_cabang,
      asal_kop: record.asal_kop,
      debit: String(record.debit),
      credit: String(record.credit),
      ...input.changes,
    };
    const kasbon = await db.kasbons.findOne({ where: { transaction_id: record.id, deleted_at: null }, transaction, lock: transaction.LOCK.UPDATE });
    if (!kasbon && updated.transaction_date !== record.transaction_date && record.record_type !== 'opening_balance') {
      const first = new Date(Date.UTC(report.year, report.month - 2, 29)).toISOString().slice(0, 10);
      const last = new Date(Date.UTC(report.year, report.month - 1, 28)).toISOString().slice(0, 10);
      if (updated.transaction_date < first || updated.transaction_date > last)
        throw new AppError('Tanggal harus sesuai rentang laporan.', 422, 'INVALID_REPORT_DATE');
    }
    assertOriginScope(actor, updated.asal_kop);
    if (updated.asal_kop !== record.asal_kop) {
      updated.asal_kop = await resolveActiveOrigin(actor, updated.asal_kop, transaction);
    }
    if (kasbon && !kasbon.realized_at && (updated.debit !== '0.00' || updated.credit !== '0.00' || updated.reference_no))
      throw new AppError('Rilis kasbon dari halaman kasbon.', 422, 'KASBON_NOT_RELEASED');
    if (kasbon?.realized_at && (updated.debit !== '0.00' || !updated.reference_no?.trim()))
      throw new AppError('Kasbon memerlukan kredit dan nomor voucher.', 422, 'INVALID_KASBON_TRANSACTION');
    if (kasbon?.realized_at && updated.transaction_date > kasbon.realized_at)
      throw new AppError('Tanggal kasbon tidak boleh melewati tanggal realisasi.', 422, 'INVALID_REALIZATION_DATE');
    if (!kasbon && (
      (updated.debit === '0.00' && updated.credit === '0.00') ||
      (updated.debit !== '0.00' && updated.credit !== '0.00')
    )) {
      throw new AppError(
        'Hanya salah satu nominal Debet atau Kredit yang boleh lebih dari nol',
        422,
        'INVALID_TRANSACTION_AMOUNT'
      );
    }
    const [account, department] = await Promise.all([
      db.accounts.findByPk(updated.account_id, { transaction }),
      db.departments.findByPk(updated.department_id, { transaction }),
    ]);
    if (!account?.is_active || !department?.is_active)
      throw new AppError(
        'Akun atau divisi tidak tersedia/aktif',
        422,
        'TRANSACTION_MASTER_INACTIVE'
      );
    if (updated.pic_name) {
      const pic = await db.pic_mappings.findOne({
        where: {
          department_id: department.id,
          normalized_name: normalizeMasterName(updated.pic_name),
          is_active: true,
        },
        transaction,
      });
      if (!pic)
        throw new AppError(
          'PIC belum terdaftar pada divisi terpilih',
          422,
          'TRANSACTION_PIC_MISSING'
        );
    }

    const before = snapshotTransaction(record);
    const previousKasbonSequence = kasbon?.sequence;
    const payload = {
      transaction_date: updated.transaction_date,
      period: updated.period,
      pic_name: updated.pic_name || null,
      department_id: department.id,
      department_name_snapshot:
        before.department_id === department.id
          ? before.department_name_snapshot
          : department.name,
      account_id: account.id,
      account_code_snapshot:
        before.account_id === account.id ? before.account_code_snapshot : account.code,
      account_name_snapshot:
        before.account_id === account.id ? before.account_name_snapshot : account.name,
      description: updated.description,
      reference_no: updated.reference_no || null,
      depo_cabang: updated.depo_cabang || null,
      asal_kop: updated.asal_kop || null,
      debit: updated.debit,
      credit: updated.credit,
    };
    let targetReport = report;
    if (kasbon) {
      const [year, month, day] = updated.transaction_date.split('-').map(Number);
      const reportDate = new Date(Date.UTC(year, month - 1 + (day >= 29 ? 1 : 0), 1));
      const targetYear = reportDate.getUTCFullYear();
      const targetMonth = reportDate.getUTCMonth() + 1;
      if (targetYear !== report.year || targetMonth !== report.month) {
        if (actor.scopeType === 'report') throw new AppError('Laporan tujuan di luar cakupan akses.', 403, 'TRANSACTION_OUT_OF_SCOPE');
        const [destination] = await db.reports.findOrCreate({ where: { year: targetYear, month: targetMonth }, defaults: { id: randomUUID(), created_at: new Date(), updated_at: new Date() }, transaction });
        targetReport = await db.reports.findByPk(destination.id, { transaction, lock: transaction.LOCK.UPDATE });
        payload.report_id = targetReport.id;
      }
      if (targetReport.id !== report.id || normalizeOrigin(record.asal_kop) !== normalizeOrigin(updated.asal_kop)) {
        const transactions = await db.transactions.findAll({ where: { report_id: targetReport.id, deleted_at: null }, attributes: ['id', 'asal_kop'], transaction, lock: transaction.LOCK.UPDATE });
        const ids = transactions.filter((item) => item.id !== record.id && normalizeOrigin(item.asal_kop) === normalizeOrigin(updated.asal_kop)).map((item) => item.id);
        const existing = await db.kasbons.findAll({ where: { deleted_at: null, transaction_id: { [Op.in]: ids } }, transaction, lock: transaction.LOCK.UPDATE });
        const sequences = existing.map((item) => item.sequence);
        await kasbon.update({ sequence: nextKasbonNumber(targetYear, targetMonth, sequences).sequence, updated_at: new Date() }, { transaction });
      }
    }
    // Keep the Excel-reported balance as an original-source snapshot.
    // Editing a movement does not revalidate the original workbook or its running balance.
    const changed = Object.entries(payload).some(
      ([key, value]) => String(value ?? '') !== String(before[key] ?? '')
    );
    if (!changed) return { changed: false, id: record.id, version: record.version };

    if (record.transaction_date !== payload.transaction_date || normalizeOrigin(record.asal_kop) !== normalizeOrigin(payload.asal_kop)) {
      payload.ledger_position = await allocateAppendPosition({ report_id: targetReport.id, asal_kop: payload.asal_kop, transaction_date: payload.transaction_date }, transaction);
    }

    const base = { ...before, ...payload };
    const fingerprintData = toFingerprintPayload(base);
    const currentFingerprint = transactionFingerprint(
      fingerprintData,
      targetReport.year,
      targetReport.month
    );
    const revisionFingerprint = transactionFingerprint(
      fingerprintData,
      targetReport.year,
      targetReport.month,
      true
    );
    const now = new Date();
    await record.update(
      {
        ...payload,
        current_fingerprint: currentFingerprint,
        revision_fingerprint: revisionFingerprint,
        version: before.version + 1,
        updated_at: now,
      },
      { transaction }
    );
    const after = snapshotTransaction(record);
    if (kasbon) {
      before.kasbon_sequence = previousKasbonSequence;
      after.kasbon_sequence = kasbon.sequence;
      before.kasbon_number = `${String(report.year).slice(-2)}${String(report.month).padStart(2, '0')}${String(previousKasbonSequence).padStart(3, '0')}`;
      after.kasbon_number = `${String(targetReport.year).slice(-2)}${String(targetReport.month).padStart(2, '0')}${String(kasbon.sequence).padStart(3, '0')}`;
    }
    await db.transaction_revisions.create(
      {
        id: randomUUID(),
        transaction_id: id,
        version: after.version,
        action: 'update',
        source: 'web',
        before_data: before,
        after_data: after,
        previous_fingerprint: before.current_fingerprint,
        new_fingerprint: currentFingerprint,
        import_row_id: null,
        access_session_id: actor.accessSessionId,
        actor_label_snapshot: actor.actorLabel,
        reason: input.reason,
        created_at: now,
      },
      { transaction }
    );
    return { changed: true, id, version: after.version };
  });
}

export async function getTransactionRevisions(actor, id, query) {
  // Share links restricted by Saved View must not bypass that filter via revisions.
  await getTransaction(actor, id);
  const row = await db.transactions.findByPk(id, { attributes: ['id', 'report_id'] });
  if (!row || (actor.scopeType === 'report' && actor.scopeReportId !== row.report_id))
    throw new AppError('Transaksi tidak ditemukan', 404, 'TRANSACTION_NOT_FOUND');
  const result = await db.transaction_revisions.findAndCountAll({
    where: { transaction_id: id },
    order: [['version', 'DESC']],
    limit: query.limit,
    offset: (query.page - 1) * query.limit,
  });
  return {
    rows: result.rows.map((record) => {
      const item = record.get({ plain: true });
      const visibleBefore =
        !item.before_data || canAccessOrigin(actor, item.before_data.asal_kop);
      const visibleAfter =
        !item.after_data || canAccessOrigin(actor, item.after_data.asal_kop);
      const after = visibleAfter && item.after_data ? { ...item.after_data } : null;
      if (actor.accessType === 'share' && after) delete after.insertion;
      return {
        id: item.id,
        version: item.version,
        action: item.action,
        source: item.source,
        actor_label: item.actor_label_snapshot,
        reason: visibleBefore && visibleAfter ? item.reason : null,
        created_at: item.created_at,
        before: visibleBefore ? item.before_data : null,
        after,
      };
    }),
    pagination: {
      page: query.page,
      limit: query.limit,
      total: result.count,
      total_pages: Math.ceil(result.count / query.limit),
    },
  };
}
