import { Op } from 'sequelize';

import { db } from '../../config/database.js';
import { assertReportScope } from '../../middlewares/authenticate.js';
import { AppError } from '../../shared/AppError.js';
import { originScopeWhere } from '../../shared/originScope.js';
import { cleanMasterName, normalizeAccountCode, normalizeMasterName } from '../masters/masters.helper.js';
import { getImportReview, getMissing, readMasters } from './imports.commit.js';
import {
  collectImportMasterKeys,
  defaultRowDecision,
  effectiveImportDecision,
  resolveImportRowChoices,
  validateRowDecision,
} from './imports.commitPolicy.js';
import {
  indexUnassignedOrigins,
  matchImportCommitRow,
  transactionFingerprint,
} from './imports.fingerprint.js';
import { canMutateBatch } from './imports.service.js';

export async function previewImportCommit(actor, id, input) {
  const batch = await db.import_batches.findByPk(id);
  if (!batch || !canMutateBatch(actor, batch))
    throw new AppError('Import tidak ditemukan', 404, 'IMPORT_NOT_FOUND');
  const review = await getImportReview(actor, id);
  if (input.review_version !== review.review_version)
    throw new AppError(
      'Versi review berubah; validasi ulang file',
      409,
      'IMPORT_REVIEW_VERSION_CONFLICT'
    );
  const rows = await db.import_rows.findAll({
    where: { import_batch_id: id },
    order: [['row_number', 'ASC']],
  });
  const choices = resolveImportRowChoices(rows, input);
  const ignored = new Set(
    rows
      .filter((item) =>
        ['skip', 'reject'].includes(
          choices.get(item.id)?.decision || defaultRowDecision(item.match_status)
        )
      )
      .map((item) => item.id)
  );
  const masters = await readMasters();
  const requiredRows = rows.filter((item) => !ignored.has(item.id));
  const missing = getMissing(requiredRows, masters);
  const summary = batch.validation_summary || {};
  const report = await db.reports.findOne({
    where: { year: summary.report_year, month: summary.report_month },
  });
  if (actor.scopeType === 'report') {
    if (!report) throw new AppError('Laporan di luar cakupan', 403, 'IMPORT_OUT_OF_SCOPE');
    assertReportScope(actor, report.id);
  }
  const current = report
    ? await db.transactions.findAll({
        where: {
          report_id: report.id,
          deleted_at: null,
          [Op.or]: [{ asal_kop: batch.asal_kop }, { asal_kop: null }],
          [Op.and]: [originScopeWhere(actor)],
        },
      })
    : [];
  const existing = current
    .filter((item) => !batch.asal_kop || item.asal_kop !== null)
    .map((item) => (item.get ? item.get({ plain: true }) : { ...item }));
  const ids = current.map((item) => item.id);
  const history = ids.length
    ? await db.transaction_revisions.findAll({
        where: { transaction_id: { [Op.in]: ids } },
        attributes: ['transaction_id', 'previous_fingerprint', 'new_fingerprint'],
      })
    : [];
  const sameFiles = await db.import_batches.findAll({
    where: {
      file_sha256: batch.file_sha256,
      sheet_name: batch.sheet_name,
      status: 'committed',
    },
    attributes: ['id'],
  });
  const context = {
    existing,
    currentHistory: history.filter((item) =>
      existing.some((tx) => tx.id === item.transaction_id)
    ),
    seenInFile: new Map(),
    unassignedIndex: indexUnassignedOrigins(
      batch.asal_kop ? current.filter((item) => item.asal_kop === null) : [],
      history
    ),
    sameFileIds: new Set(sameFiles.map((item) => item.id)),
    activeOpening: false,
  };
  const totals = { inserted: 0, updated: 0, skipped: 0, rejected: 0, pending: 0 };
  const blockers = [];
  const allKeys = collectImportMasterKeys(rows);
  const requiredKeys = collectImportMasterKeys(requiredRows);
  for (const type of ['accounts', 'departments', 'branches']) {
    const approved = input.approved_masters[type];
    if (
      new Set(approved).size !== approved.length ||
      approved.some(
        (key) =>
          (requiredKeys[type].has(key) || !allKeys[type].has(key)) &&
          !missing[type].some((item) => item.key === key)
      )
    )
      blockers.push({
        message: 'Persetujuan master berubah. Kembali mengatur file dan validasi ulang.',
      });
  }
  if (rows.length !== batch.total_rows || !rows.length)
    blockers.push({ message: 'Draft tidak lengkap. Validasi ulang file.' });
  if (Date.now() - new Date(batch.created_at).getTime() > 7 * 86400000)
    blockers.push({ message: 'Draft lebih dari 7 hari. Validasi ulang file.' });
  for (const [index, item] of rows.entries()) {
    const choice = choices.get(item.id);
    if (ignored.has(item.id)) {
      totals[choice?.decision === 'reject' ? 'rejected' : 'skipped']++;
      continue;
    }
    const row = { ...item.normalized_data };
    const problems = [];
    if (row.pic_name && (cleanMasterName(row.pic_name).length > 150 || normalizeMasterName(row.pic_name).length > 150))
      problems.push('Nama PIC maksimal 150 karakter');
    const rowMissing = getMissing([item], masters);
    for (const type of ['accounts', 'departments', 'branches']) {
      for (const master of rowMissing[type]) {
        if (!input.approved_masters[type].includes(master.key))
          problems.push(`Setujui master ${master.name || master.code}`);
        else if (!review.can_manage_master)
          problems.push('Akun tidak memiliki izin mendaftarkan master');
      }
    }
    problems.push(...rowMissing.inactive);
    problems.push(
      ...(item.validation_issues || []).filter(
        (issue) => !/belum terdaftar|nonaktif/.test(issue)
      )
    );
    if (
      !row.transaction_date ||
      !row.description ||
      row.debit == null ||
      row.credit == null
    )
      problems.push('Data baris belum lengkap');
    if (row.record_type === 'transaction') {
      const departmentKey = normalizeMasterName(row.department_name);
      row.department_id =
        masters.departments.get(departmentKey)?.id || `preview:${departmentKey}`;
      row.account_id =
        masters.accounts.get(normalizeAccountCode(row.account_code))?.id || null;
    } else {
      row.department_id = null;
      row.account_id = null;
    }
    row.exact_fingerprint = transactionFingerprint(
      row,
      summary.report_year,
      summary.report_month
    );
    row.revision_fingerprint = transactionFingerprint(
      row,
      summary.report_year,
      summary.report_month,
      true
    );
    const match = matchImportCommitRow(row, item, context);
    const decision = effectiveImportDecision(item, match, choice);
    if (decision === 'pending') problems.push('Pilih keputusan untuk baris ini');
    else {
      try {
        validateRowDecision(match.match_status, decision, match);
      } catch (error) {
        problems.push(error.message);
      }
    }
    if (decision === 'overwrite') {
      if (!review.can_overwrite) problems.push('Izin overwrite tidak tersedia');
      const tx = existing.find((entry) => entry.id === match.matched_transaction_id);
      if (
        !tx ||
        tx.id !== item.matched_transaction_id ||
        choice?.expected_transaction_version !==
          item.match_details?.expected_transaction_version ||
        tx.version !== choice?.expected_transaction_version ||
        tx.version !== match.match_details?.expected_transaction_version
      )
        problems.push(
          'Kandidat atau versi transaksi berubah. Validasi ulang file sebelum overwrite.'
        );
    }
    if (
      row.record_type === 'opening_balance' &&
      ['insert', 'insert_as_new'].includes(decision)
    ) {
      if (context.activeOpening) problems.push('Saldo awal aktif sudah ada di laporan ini');
      context.activeOpening = true;
    }
    if (problems.length) {
      totals.pending++;
      blockers.push({
        row_id: item.id,
        row_number: item.row_number,
        page: Math.floor(index / 100) + 1,
        message: [...new Set(problems)].join('; '),
      });
    } else {
      if (decision === 'overwrite') {
        const target = existing.find((entry) => entry.id === match.matched_transaction_id);
        Object.assign(target, {
          ...row,
          current_fingerprint: row.exact_fingerprint,
          version: target.version + 1,
        });
      }
      totals[
        decision === 'overwrite'
          ? 'updated'
          : ['insert', 'insert_as_new'].includes(decision)
            ? 'inserted'
            : decision === 'reject'
              ? 'rejected'
              : 'skipped'
      ]++;
    }
  }
  for (const conflict of missing.conflicts.filter((item) => item.issue))
    blockers.push({ message: conflict.issue });
  if (review.has_discrepancy && !review.can_override_reconciliation)
    blockers.push({
      target: 'reconciliation',
      message: 'Selisih rekonsiliasi memerlukan izin override.',
    });
  if (
    (review.has_discrepancy || review.reconciliation === 'unverifiable') &&
    !input.override_reason?.trim()
  )
    blockers.push({
      target: 'kop-review-reason',
      message: 'Isi alasan / catatan verifikasi.',
    });
  if (
    review.reconciliation === 'unverifiable' &&
    !review.has_discrepancy &&
    !input.acknowledge_unverifiable
  )
    blockers.push({
      target: 'kop-review-acknowledged',
      message: 'Konfirmasi bahwa rekonsiliasi belum dapat diverifikasi.',
    });
  for (const change of input.account_updates) {
    if (
      !requiredRows.some(
        (item) =>
          normalizeAccountCode(item.normalized_data?.account_code) ===
          normalizeAccountCode(change.code)
      )
    )
      continue;
    const account = masters.accounts.get(normalizeAccountCode(change.code));
    if (
      !review.can_manage_master ||
      !review.can_update_shared_master ||
      !account?.is_active ||
      account.version !== change.expected_version
    )
      blockers.push({
        message: `Persetujuan perubahan akun ${change.code} tidak sesuai izin atau versi terbaru.`,
      });
  }
  return {
    review_version: review.review_version,
    totals,
    missing,
    blockers: blockers.slice(0, 200),
    blocker_count: blockers.length,
    ready: blockers.length === 0,
  };
}
