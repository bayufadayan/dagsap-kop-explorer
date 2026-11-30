import { randomUUID } from 'node:crypto';

import { Op, UniqueConstraintError } from 'sequelize';

import { db, sequelize } from '../../config/database.js';
import { assertReportScope } from '../../middlewares/authenticate.js';
import { AppError } from '../../shared/AppError.js';
import { originScopeWhere } from '../../shared/originScope.js';
import {
  cleanMasterName,
  normalizeAccountCode,
  normalizeMasterName,
  snapshotMaster,
} from '../masters/masters.helper.js';
import { resolveActiveOrigin } from '../masters/originMaster.service.js';
import {
  collectImportMasterKeys,
  defaultRowDecision,
  masterApprovalKey,
  validateRowDecision,
} from './imports.commitPolicy.js';
import {
  classifyImportRow,
  flagUnassignedOriginMatch,
  indexUnassignedOrigins,
  normalizeText,
  transactionFingerprint,
} from './imports.fingerprint.js';
import { canAccessBatch, canMutateBatch } from './imports.service.js';

const MAX_PREVIEW_MASTERS = 500;
const SEVEN_DAYS_MS = 7 * 86400000;

function snapshotTransaction(record) {
  const plain = record.get ? record.get({ plain: true }) : record;
  const columns = [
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
    'debit',
    'credit',
    'reported_balance',
    'asal_kop',
    'initial_fingerprint',
    'current_fingerprint',
    'revision_fingerprint',
    'fingerprint_scheme',
    'version',
    'origin_import_batch_id',
    'deleted_at',
  ];
  return Object.fromEntries(columns.map((field) => [field, plain[field] ?? null]));
}

async function logMaster(
  record,
  type,
  actor,
  batchId,
  importRowId,
  transaction,
  before = null
) {
  const key =
    type === 'account'
      ? 'accounts'
      : type === 'department'
        ? 'departments'
        : type === 'depo_cabang'
          ? 'depo-cabang'
          : 'pic-mappings';
  const after = snapshotMaster(key, record);
  await db.master_revisions.create(
    {
      id: randomUUID(),
      entity_type: type,
      entity_id: record.id,
      version: after.version,
      action: before ? 'update' : 'create',
      source: 'import',
      before_data: before,
      after_data: after,
      import_batch_id: batchId,
      import_row_id: importRowId || null,
      access_session_id: actor.accessSessionId,
      actor_label_snapshot: actor.actorLabel,
      created_at: new Date(),
    },
    { transaction }
  );
}

async function logTransaction(record, actor, rowId, transaction, before = null) {
  const after = snapshotTransaction(record);
  await db.transaction_revisions.create(
    {
      id: randomUUID(),
      transaction_id: record.id,
      version: record.version,
      action: before ? 'overwrite' : 'create',
      source: 'import',
      before_data: before,
      after_data: after,
      previous_fingerprint: before?.current_fingerprint || null,
      new_fingerprint: record.current_fingerprint,
      import_row_id: rowId,
      access_session_id: actor.accessSessionId,
      actor_label_snapshot: actor.actorLabel,
      created_at: new Date(),
    },
    { transaction }
  );
}

async function readMasters(transaction) {
  const [accounts, departments, pics, branches] = await Promise.all([
    db.accounts.findAll({ transaction }),
    db.departments.findAll({ transaction }),
    db.pic_mappings.findAll({ transaction }),
    db.depo_cabang_masters.findAll({ transaction }),
  ]);
  return {
    accounts: new Map(accounts.map((item) => [normalizeAccountCode(item.code), item])),
    departments: new Map(departments.map((item) => [normalizeMasterName(item.name), item])),
    branches: new Map(branches.map((item) => [normalizeMasterName(item.name), item])),
    pics: new Map(
      pics.map((item) => [`${item.department_id}::${normalizeMasterName(item.name)}`, item])
    ),
  };
}

function getMissing(rows, masters) {
  const accounts = new Map();
  const departments = new Map();
  const pics = new Map();
  const branches = new Map();
  const conflicts = new Map();
  const inactive = new Map();
  for (const item of rows) {
    const row = item.normalized_data;
    if (!row) continue;
    if (row.depo_cabang) {
      const key = normalizeMasterName(row.depo_cabang);
      const branch = masters.branches.get(key);
      if (branch && !branch.is_active)
        inactive.set(
          `b:${key}`,
          `Departemen ${row.depo_cabang} nonaktif; aktifkan lewat Settings.`
        );
      if (!branch && !branches.has(key))
        branches.set(key, {
          key,
          name: cleanMasterName(row.depo_cabang),
          row_number: item.row_number,
        });
    }
    if (row.record_type === 'opening_balance') continue;
    const accountKey = masterApprovalKey('account', row);
    const departmentKey = masterApprovalKey('department', row);
    const picKey = masterApprovalKey('pic_mapping', row);
    const account = masters.accounts.get(accountKey);
    const department = masters.departments.get(departmentKey);
    if (account && !account.is_active)
      inactive.set(
        `a:${accountKey}`,
        `Akun ${accountKey} nonaktif; aktifkan lewat Settings.`
      );
    if (!account && accountKey) {
      if (!accounts.has(accountKey))
        accounts.set(accountKey, {
          key: accountKey,
          code: accountKey,
          name: row.account_name,
          row_number: item.row_number,
        });
      else if (
        normalizeText(accounts.get(accountKey).name) !== normalizeText(row.account_name)
      )
        conflicts.set(`a:${accountKey}`, {
          key: accountKey,
          issue: 'Nama akun baru berbeda antarbaris. Pastikan master yang disetujui benar.',
        });
    }
    if (
      account?.is_active &&
      row.account_name &&
      normalizeText(account.name) !== normalizeText(row.account_name)
    ) {
      conflicts.set(`name:${accountKey}:${normalizeText(row.account_name)}`, {
        key: accountKey,
        code: accountKey,
        excel_name: row.account_name,
        database_name: account.name,
        expected_version: account.version,
        type: 'account_name',
      });
    }
    if (department && !department.is_active)
      inactive.set(
        `d:${departmentKey}`,
        `Divisi ${row.department_name} nonaktif; aktifkan lewat Settings.`
      );
    if (!department && departmentKey && !departments.has(departmentKey)) {
      departments.set(departmentKey, {
        key: departmentKey,
        name: row.department_name,
        row_number: item.row_number,
      });
    }
    if (row.pic_name) {
      const existingPic = department
        ? masters.pics.get(`${department.id}::${normalizeMasterName(row.pic_name)}`)
        : null;
      if (existingPic && !existingPic.is_active)
        inactive.set(
          `p:${picKey}`,
          `PIC ${row.pic_name} nonaktif; aktifkan lewat Settings.`
        );
      if (!existingPic && !pics.has(picKey))
        pics.set(picKey, {
          key: picKey,
          name: row.pic_name,
          department_name: row.department_name,
          row_number: item.row_number,
        });
    }
  }
  return {
    accounts: [...accounts.values()],
    departments: [...departments.values()],
    pics: [...pics.values()],
    branches: [...branches.values()],
    conflicts: [...conflicts.values()],
    inactive: [...inactive.values()],
  };
}

export async function getImportReview(actor, id) {
  const batch = await db.import_batches.findByPk(id);
  if (!batch || !canAccessBatch(actor, batch))
    throw new AppError('Import tidak ditemukan', 404, 'IMPORT_NOT_FOUND');
  if (batch.status !== 'review')
    throw new AppError('Import bukan draft review', 409, 'IMPORT_NOT_DRAFT');
  const rows = await db.import_rows.findAll({
    where: { import_batch_id: id },
    order: [['row_number', 'ASC']],
  });
  const missing = getMissing(rows, await readMasters());
  const count =
    missing.accounts.length +
    missing.departments.length +
    missing.pics.length +
    missing.branches.length;
  if (count > MAX_PREVIEW_MASTERS)
    throw new AppError(
      'Terlalu banyak master baru; pecah Excel menjadi beberapa file',
      422,
      'TOO_MANY_MASTERS'
    );
  return {
    id,
    review_version: batch.review_version,
    status: batch.status,
    reconciliation: batch.validation_summary?.status || batch.reconciliation_status,
    reconciliation_reason: batch.validation_summary?.reason,
    can_manage_master:
      actor.permissions.includes('masters.manage') && actor.scopeType !== 'report',
    can_update_shared_master: actor.originScope === null,
    can_overwrite: actor.permissions.includes('transactions.overwrite'),
    can_override_reconciliation: actor.permissions.includes('imports.validation.override'),
    has_discrepancy:
      batch.reconciliation_status === 'mismatch' ||
      batch.validation_summary?.totals_match === false ||
      batch.validation_summary?.footer_balance_match === false ||
      Boolean(batch.validation_summary?.balance_checks?.mismatches?.length),
    missing,
    total_rows: rows.length,
    default_decisions: {
      new: 'insert',
      exact_duplicate: 'skip',
      historical_match: 'skip',
      period_candidate: 'keep_database',
      amount_candidate: 'keep_database',
      ambiguous: 'pending',
      invalid: 'pending',
    },
  };
}

export async function commitOfficialImport(actor, id, input) {
  try {
    return await sequelize.transaction(async (transaction) => {
      const batch = await db.import_batches.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!batch || !canMutateBatch(actor, batch))
        throw new AppError('Import tidak ditemukan', 404, 'IMPORT_NOT_FOUND');
      await resolveActiveOrigin(actor, batch.asal_kop, transaction);
      if (batch.status !== 'review')
        throw new AppError('Import sudah diproses / dibatalkan', 409, 'IMPORT_NOT_DRAFT');
      if (batch.review_version !== input.review_version)
        throw new AppError(
          'Versi review berubah; muat ulang',
          409,
          'IMPORT_REVIEW_VERSION_CONFLICT'
        );
      if (Date.now() - new Date(batch.created_at).getTime() > SEVEN_DAYS_MS)
        throw new AppError(
          'Draft lebih dari 7 hari; validasi ulang file',
          409,
          'IMPORT_DRAFT_EXPIRED'
        );
      const summary = batch.validation_summary || {};
      const reconciliation = batch.reconciliation_status;
      const hasDiscrepancy =
        reconciliation === 'mismatch' ||
        summary.totals_match === false ||
        summary.footer_balance_match === false ||
        Boolean(summary.balance_checks?.mismatches?.length);
      if (hasDiscrepancy) {
        if (
          !actor.permissions.includes('imports.validation.override') ||
          !input.override_reason?.trim()
        ) {
          throw new AppError(
            'Rekonsiliasi mismatch; perlu izin override dan alasan tertulis',
            422,
            'IMPORT_RECONCILIATION_MISMATCH'
          );
        }
      }
      if (
        reconciliation === 'unverifiable' &&
        !hasDiscrepancy &&
        (!input.acknowledge_unverifiable || !input.override_reason?.trim())
      ) {
        throw new AppError(
          'Rekonsiliasi belum terverifikasi; konfirmasi dengan alasan',
          422,
          'IMPORT_RECONCILIATION_UNVERIFIED'
        );
      }

      const allRows = await db.import_rows.findAll({
        where: { import_batch_id: id },
        order: [['row_number', 'ASC']],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!allRows.length || allRows.length !== batch.total_rows)
        throw new AppError('Draft tidak lengkap', 409, 'IMPORT_INCOMPLETE_DRAFT');
      const overrides = new Map(input.row_decisions.map((item) => [item.row_id, item]));
      const resetIds = new Set(input.row_decision_resets);
      const bulkOverrides = new Map(
        input.bulk_row_decisions.map((item) => [item.match_status, item.decision])
      );
      const rowIds = new Set(allRows.map((row) => row.id));
      if (
        overrides.size !== input.row_decisions.length ||
        resetIds.size !== input.row_decision_resets.length ||
        bulkOverrides.size !== input.bulk_row_decisions.length ||
        input.row_decisions.some(
          (item) => !rowIds.has(item.row_id) || resetIds.has(item.row_id)
        ) ||
        input.row_decision_resets.some((rowId) => !rowIds.has(rowId))
      ) {
        throw new AppError(
          'Keputusan mengandung baris duplikat atau asing',
          422,
          'INVALID_IMPORT_ROW_ID'
        );
      }
      const rowChoices = new Map(
        allRows.map((item) => {
          const bulkDecision = bulkOverrides.get(item.match_status);
          const choice =
            overrides.get(item.id) ||
            (!resetIds.has(item.id) && bulkDecision
              ? {
                  decision: bulkDecision,
                  ...(bulkDecision === 'overwrite'
                    ? {
                        expected_transaction_version:
                          item.match_details?.expected_transaction_version,
                      }
                    : {}),
                }
              : null);
          return [item.id, choice];
        })
      );
      const ignoredRowIds = new Set(
        allRows
          .filter((item) =>
            ['skip', 'reject'].includes(
              rowChoices.get(item.id)?.decision || defaultRowDecision(item.match_status)
            )
          )
          .map((item) => item.id)
      );
      const masterRows = allRows.filter((item) => !ignoredRowIds.has(item.id));
      const expectedYear = summary.report_year;
      const expectedMonth = summary.report_month;
      if (!Number.isInteger(expectedYear) || !Number.isInteger(expectedMonth))
        throw new AppError('Periode laporan tidak valid', 409, 'INVALID_REPORT_PERIOD');
      let report = await db.reports.findOne({
        where: { year: expectedYear, month: expectedMonth },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (actor.scopeType === 'report') {
        if (!report)
          throw new AppError(
            'Tidak bisa membuat laporan di luar cakupan share',
            403,
            'IMPORT_OUT_OF_SCOPE'
          );
        assertReportScope(actor, report.id);
      }
      const now = new Date();
      if (!report)
        report = await db.reports.create(
          {
            id: randomUUID(),
            year: expectedYear,
            month: expectedMonth,
            created_at: now,
            updated_at: now,
          },
          { transaction }
        );
      // Locking the report serializes imports for the same report. Lock active rows before matching.
      const existingIncludingUnassigned = await db.transactions.findAll({
        where: {
          report_id: report.id,
          [Op.or]: [{ asal_kop: batch.asal_kop }, { asal_kop: null }],
          [Op.and]: [originScopeWhere(actor)],
          deleted_at: null,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const existing = batch.asal_kop
        ? existingIncludingUnassigned.filter((item) => item.asal_kop !== null)
        : existingIncludingUnassigned;
      const unassigned = batch.asal_kop
        ? existingIncludingUnassigned.filter((item) => item.asal_kop === null)
        : [];
      const sameFiles = await db.import_batches.findAll({
        where: {
          file_sha256: batch.file_sha256,
          sheet_name: batch.sheet_name,
          status: 'committed',
        },
        attributes: ['id'],
        transaction,
      });
      const sameFileIds = new Set(sameFiles.map((entry) => entry.id));
      const priorIds = new Set(existingIncludingUnassigned.map((item) => item.id));
      const previousRevisions = priorIds.size
        ? await db.transaction_revisions.findAll({
            where: { transaction_id: { [Op.in]: [...priorIds] } },
            attributes: ['transaction_id', 'previous_fingerprint', 'new_fingerprint'],
            transaction,
          })
        : [];

      const beforeMasters = await readMasters(transaction);
      const proposed = getMissing(masterRows, beforeMasters);
      const allMasterKeys = collectImportMasterKeys(allRows);
      const requiredMasterKeys = collectImportMasterKeys(masterRows);
      const proposedKeys = {
        accounts: new Set(proposed.accounts.map((item) => item.key)),
        departments: new Set(proposed.departments.map((item) => item.key)),
        pics: new Set(proposed.pics.map((item) => item.key)),
        branches: new Set(proposed.branches.map((item) => item.key)),
      };
      const approvedMasters = {};
      for (const type of ['accounts', 'departments', 'pics', 'branches']) {
        approvedMasters[type] = input.approved_masters[type].filter(
          (key) => requiredMasterKeys[type].has(key) || !allMasterKeys[type].has(key)
        );
        if (
          new Set(input.approved_masters[type]).size !==
            input.approved_masters[type].length ||
          approvedMasters[type].some((key) => !proposedKeys[type].has(key))
        ) {
          throw new AppError(
            'Persetujuan master sudah tidak sesuai; muat ulang review',
            409,
            'IMPORT_MASTER_REVIEW_STALE'
          );
        }
      }
      if (proposed.inactive.length)
        throw new AppError(proposed.inactive[0], 422, 'IMPORT_INACTIVE_MASTER');
      if (proposed.conflicts.some((item) => item.issue)) {
        throw new AppError(
          'Nama akun baru tidak konsisten antarbaris. Benahi Excel dan validasi ulang.',
          422,
          'IMPORT_CONFLICTING_NEW_ACCOUNT'
        );
      }
      if (
        new Set(input.account_updates.map((item) => normalizeAccountCode(item.code)))
          .size !== input.account_updates.length
      ) {
        throw new AppError(
          'Satu akun hanya boleh diperbarui satu kali per import',
          422,
          'IMPORT_ACCOUNT_UPDATE_DUPLICATE'
        );
      }
      const requiredAccountCodes = new Set(
        masterRows.map((item) => normalizeAccountCode(item.normalized_data?.account_code))
      );
      const accountUpdates = input.account_updates.filter((item) =>
        requiredAccountCodes.has(normalizeAccountCode(item.code))
      );
      const requestedMasterChange =
        Object.values(approvedMasters).some((list) => list.length) || accountUpdates.length;
      if (accountUpdates.length && actor.originScope !== null)
        throw new AppError(
          'Perubahan master bersama memerlukan cakupan Semua Asal KOP',
          403,
          'ORIGIN_SCOPE_MASTER_RESTRICTED'
        );
      if (
        requestedMasterChange &&
        (!actor.permissions.includes('masters.manage') || actor.scopeType === 'report')
      )
        throw new AppError(
          'Tidak memiliki izin untuk mendaftarkan master',
          403,
          'FORBIDDEN'
        );
      const firstMasterRow = (number) =>
        allRows.find((item) => item.row_number === number)?.id;
      for (const item of proposed.branches) {
        if (!approvedMasters.branches.includes(item.key)) continue;
        const record = await db.depo_cabang_masters.create(
          {
            id: randomUUID(),
            name: item.name,
            normalized_name: item.key,
            aliases: [],
            is_active: true,
            version: 1,
            created_at: now,
            updated_at: now,
          },
          { transaction }
        );
        await logMaster(
          record,
          'depo_cabang',
          actor,
          id,
          firstMasterRow(item.row_number),
          transaction
        );
      }
      for (const item of proposed.departments) {
        if (!approvedMasters.departments.includes(item.key)) continue;
        const record = await db.departments.create(
          {
            id: randomUUID(),
            name: cleanMasterName(item.name),
            normalized_name: item.key,
            is_active: true,
            version: 1,
            created_at: now,
            updated_at: now,
          },
          { transaction }
        );
        await logMaster(
          record,
          'department',
          actor,
          id,
          firstMasterRow(item.row_number),
          transaction
        );
      }
      for (const item of proposed.accounts) {
        if (!approvedMasters.accounts.includes(item.key)) continue;
        if (!item.name?.trim())
          throw new AppError(
            `Nama akun ${item.code} kosong`,
            422,
            'IMPORT_ACCOUNT_NAME_REQUIRED'
          );
        const record = await db.accounts.create(
          {
            id: randomUUID(),
            code: item.key,
            name: cleanMasterName(item.name),
            is_active: true,
            version: 1,
            created_at: now,
            updated_at: now,
          },
          { transaction }
        );
        await logMaster(
          record,
          'account',
          actor,
          id,
          firstMasterRow(item.row_number),
          transaction
        );
      }
      let masters = await readMasters(transaction);
      for (const item of proposed.pics) {
        if (!approvedMasters.pics.includes(item.key)) continue;
        const department = masters.departments.get(
          normalizeMasterName(item.department_name)
        );
        if (!department?.is_active)
          throw new AppError(
            `Divisi untuk PIC ${item.name} belum aktif`,
            422,
            'IMPORT_PIC_DEPARTMENT_REQUIRED'
          );
        const existingPic = masters.pics.get(
          `${department.id}::${normalizeMasterName(item.name)}`
        );
        if (existingPic) continue;
        const record = await db.pic_mappings.create(
          {
            id: randomUUID(),
            name: cleanMasterName(item.name),
            normalized_name: normalizeMasterName(item.name),
            department_id: department.id,
            is_active: true,
            version: 1,
            created_at: now,
            updated_at: now,
          },
          { transaction }
        );
        await logMaster(
          record,
          'pic_mapping',
          actor,
          id,
          firstMasterRow(item.row_number),
          transaction
        );
      }
      masters = await readMasters(transaction);
      for (const change of accountUpdates) {
        const record = masters.accounts.get(normalizeAccountCode(change.code));
        if (!record?.is_active || record.version !== change.expected_version)
          throw new AppError(
            `Versi master akun ${change.code} berubah`,
            409,
            'IMPORT_MASTER_VERSION_CONFLICT'
          );
        if (normalizeText(record.name) === normalizeText(change.name)) continue;
        const conflict = proposed.conflicts.some(
          (item) =>
            item.type === 'account_name' &&
            item.code === change.code &&
            normalizeText(item.excel_name) === normalizeText(change.name)
        );
        if (!conflict)
          throw new AppError(
            'Perubahan nama akun tidak berasal dari Excel review',
            422,
            'IMPORT_MASTER_CHANGE_INVALID'
          );
        const before = snapshotMaster('accounts', record);
        await record.update(
          {
            name: cleanMasterName(change.name),
            version: record.version + 1,
            updated_at: now,
          },
          { transaction }
        );
        await logMaster(record, 'account', actor, id, null, transaction, before);
      }

      const seenInFile = new Map();
      const branchNames = [
        ...new Set(
          masterRows.map((item) => item.normalized_data?.depo_cabang).filter(Boolean)
        ),
      ];
      if (batch.asal_kop && branchNames.length) {
        const activeBranches = await db.depo_cabang_masters.findAll({
          where: { name: { [Op.in]: branchNames }, is_active: true },
          attributes: ['name'],
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        const activeNames = new Set(
          activeBranches.map((branch) => normalizeMasterName(branch.name))
        );
        if (branchNames.some((name) => !activeNames.has(normalizeMasterName(name))))
          throw new AppError(
            'Master Departemen berubah atau nonaktif. Validasi ulang file.',
            409,
            'IMPORT_BRANCH_MASTER_CHANGED'
          );
      }
      const currentIds = new Set(existing.map((entry) => entry.id));
      const currentHistory = previousRevisions.filter((entry) =>
        currentIds.has(entry.transaction_id)
      );
      const unassignedIndex = indexUnassignedOrigins(unassigned, previousRevisions);
      const updated = [];
      const totals = { inserted: 0, updated: 0, skipped: 0, rejected: 0 };
      let activeOpening = false;
      for (const item of allRows) {
        const choice = rowChoices.get(item.id);
        if (ignoredRowIds.has(item.id)) {
          const decision = choice?.decision || defaultRowDecision(item.match_status);
          if (decision === 'reject') totals.rejected++;
          else totals.skipped++;
          updated.push({
            item,
            row: item.normalized_data,
            match: {
              match_status: item.match_status,
              match_details: item.match_details,
              matched_transaction_id: item.matched_transaction_id,
            },
            decision,
            tx: null,
            choice,
          });
          continue;
        }
        const row = { ...item.normalized_data };
        if (
          !row ||
          !row.transaction_date ||
          !row.description ||
          row.debit == null ||
          row.credit == null
        )
          throw new AppError(
            `Baris ${item.row_number} belum lengkap`,
            422,
            'IMPORT_INVALID_ROW'
          );
        const rawIssues = (item.validation_issues || []).filter(
          (issue) => !/belum terdaftar|nonaktif/.test(issue)
        );
        if (rawIssues.length)
          throw new AppError(
            `Baris ${item.row_number}: ${rawIssues[0]}`,
            422,
            'IMPORT_INVALID_ROW'
          );
        if (row.record_type === 'transaction') {
          const account = masters.accounts.get(normalizeAccountCode(row.account_code));
          const department = masters.departments.get(
            normalizeMasterName(row.department_name)
          );
          const pic =
            row.pic_name && department
              ? masters.pics.get(`${department.id}::${normalizeMasterName(row.pic_name)}`)
              : true;
          if (
            !account?.is_active ||
            !department?.is_active ||
            (pic !== true && !pic?.is_active)
          ) {
            throw new AppError(
              `Baris ${item.row_number}: master belum lengkap/aktif`,
              422,
              'IMPORT_MASTER_MISSING'
            );
          }
          if (row.pic_name && !pic)
            throw new AppError(
              `Baris ${item.row_number}: PIC belum terdaftar`,
              422,
              'IMPORT_PIC_MISSING'
            );
          row.account_id = account.id;
          row.department_id = department.id;
          row.account_name_snapshot = account.name;
          row.department_name_snapshot = department.name;
        } else {
          row.account_id = null;
          row.department_id = null;
          row.account_name_snapshot = row.account_name || null;
          row.department_name_snapshot = row.department_name || null;
        }
        row.exact_fingerprint = transactionFingerprint(row, expectedYear, expectedMonth);
        row.revision_fingerprint = transactionFingerprint(
          row,
          expectedYear,
          expectedMonth,
          true
        );
        let match = classifyImportRow(
          { ...row, issues: [], row_number: item.row_number },
          row.record_type === 'opening_balance' ? [] : existing,
          row.record_type === 'opening_balance' ? [] : currentHistory,
          seenInFile
        );
        if (row.record_type !== 'opening_balance')
          match = flagUnassignedOriginMatch(match, row, unassignedIndex);
        if (
          row.record_type === 'opening_balance' &&
          match.match_status === 'new' &&
          existing.some(
            (entry) =>
              entry.record_type === 'opening_balance' &&
              sameFileIds.has(entry.origin_import_batch_id)
          )
        )
          match = {
            match_status: 'ambiguous',
            matched_transaction_id: null,
            match_details: { source: 'same_source_file' },
          };
        if (
          row.record_type === 'opening_balance' &&
          activeOpening &&
          match.match_status === 'new'
        )
          match = {
            match_status: 'ambiguous',
            matched_transaction_id: null,
            match_details: { source: 'existing_opening_balance' },
          };
        let decision = choice?.decision || defaultRowDecision(match.match_status);
        if (
          decision === 'insert_as_new' &&
          match.match_status === 'new' &&
          [
            'exact_duplicate',
            'historical_match',
            'ambiguous',
            'period_candidate',
            'amount_candidate',
          ].includes(item.match_status)
        ) {
          decision = 'insert';
        }
        if (decision === 'pending')
          throw new AppError(
            `Baris ${item.row_number} ambigu: pilih Skip atau Insert sebagai baru`,
            422,
            'IMPORT_REVIEW_REQUIRED'
          );
        validateRowDecision(match.match_status, decision, match);
        if (
          decision === 'overwrite' &&
          !actor.permissions.includes('transactions.overwrite')
        )
          throw new AppError('Izin overwrite tidak tersedia', 403, 'FORBIDDEN');
        let tx = null;
        if (decision === 'overwrite') {
          tx = existing.find((entry) => entry.id === match.matched_transaction_id);
          if (
            !tx ||
            tx.id !== item.matched_transaction_id ||
            choice.expected_transaction_version !==
              item.match_details?.expected_transaction_version ||
            choice.expected_transaction_version !== tx.version ||
            choice.expected_transaction_version !==
              match.match_details.expected_transaction_version
          ) {
            throw new AppError(
              `Baris ${item.row_number}: kandidat atau versi transaksi berubah; muat ulang review`,
              409,
              'IMPORT_TRANSACTION_VERSION_CONFLICT'
            );
          }
          const before = snapshotTransaction(tx);
          await tx.update(
            {
              transaction_date: row.transaction_date,
              period: row.period,
              pic_name: row.pic_name || null,
              department_id: row.department_id,
              department_name_snapshot: row.department_name_snapshot || null,
              account_id: row.account_id,
              account_code_snapshot: row.account_code || null,
              account_name_snapshot: row.account_name_snapshot || null,
              description: row.description,
              reference_no: row.reference_no || null,
              depo_cabang: row.depo_cabang || null,
              asal_kop: batch.asal_kop,
              debit: row.debit,
              credit: row.credit,
              reported_balance: row.reported_balance,
              current_fingerprint: row.exact_fingerprint,
              revision_fingerprint: row.revision_fingerprint,
              version: tx.version + 1,
              updated_at: now,
            },
            { transaction }
          );
          await logTransaction(tx, actor, item.id, transaction, before);
          totals.updated++;
        } else if (['insert', 'insert_as_new'].includes(decision)) {
          if (row.record_type === 'opening_balance' && activeOpening)
            throw new AppError(
              'Saldo awal aktif sudah ada di laporan ini',
              409,
              'IMPORT_OPENING_BALANCE_EXISTS'
            );
          tx = await db.transactions.create(
            {
              id: randomUUID(),
              report_id: report.id,
              transaction_date: row.transaction_date,
              period: row.period || '',
              record_type: row.record_type,
              pic_name: row.pic_name || null,
              department_id: row.department_id,
              department_name_snapshot: row.department_name_snapshot || null,
              account_id: row.account_id,
              account_code_snapshot: row.account_code || null,
              account_name_snapshot: row.account_name_snapshot || null,
              description: row.description,
              reference_no: row.reference_no || null,
              depo_cabang: row.depo_cabang || null,
              asal_kop: batch.asal_kop,
              debit: row.debit,
              credit: row.credit,
              reported_balance: row.reported_balance,
              initial_fingerprint: row.exact_fingerprint,
              current_fingerprint: row.exact_fingerprint,
              revision_fingerprint: row.revision_fingerprint,
              fingerprint_scheme: 1,
              version: 1,
              origin_import_batch_id: id,
              created_at: now,
              updated_at: now,
            },
            { transaction }
          );
          await logTransaction(tx, actor, item.id, transaction);
          if (row.record_type === 'opening_balance') activeOpening = true;
          totals.inserted++;
        } else if (decision === 'reject') totals.rejected++;
        else totals.skipped++;
        updated.push({ item, row, match, decision, tx, choice });
      }
      // Apply row decisions only after all validations pass. Whole transaction rolls back on failure.
      for (const entry of updated) {
        await entry.item.update(
          {
            row_type: ignoredRowIds.has(entry.item.id)
              ? entry.item.row_type
              : entry.row.record_type,
            normalized_data: entry.row,
            exact_fingerprint: entry.row?.exact_fingerprint || entry.item.exact_fingerprint,
            revision_fingerprint:
              entry.row?.revision_fingerprint || entry.item.revision_fingerprint,
            match_status: entry.match.match_status,
            match_details: entry.match.match_details || null,
            matched_transaction_id: entry.match.matched_transaction_id || null,
            transaction_id:
              entry.tx?.id ||
              (entry.decision === 'keep_database'
                ? entry.match.matched_transaction_id
                : null),
            decision: entry.decision,
            decided_by_session_id: actor.accessSessionId,
            decided_at: now,
            validation_issues: ignoredRowIds.has(entry.item.id)
              ? entry.item.validation_issues
              : null,
            rollback_state: entry.tx ? 'pending' : 'not_applicable',
          },
          { transaction }
        );
      }
      await batch.update(
        {
          report_id: report.id,
          status: 'committed',
          review_version: batch.review_version + 1,
          review_config: {
            approved_masters: input.approved_masters,
            account_updates: input.account_updates,
            row_decisions: input.row_decisions,
            acknowledge_unverifiable: input.acknowledge_unverifiable,
            override_reason: input.override_reason || null,
          },
          reviewed_at: now,
          committed_at: now,
          updated_at: now,
          inserted_count: totals.inserted,
          updated_count: totals.updated,
          skipped_count: totals.skipped,
          rejected_count: totals.rejected,
        },
        { transaction }
      );
      return {
        id,
        status: 'committed',
        report_id: report.id,
        review_version: batch.review_version,
        ...totals,
      };
    });
  } catch (error) {
    if (
      error instanceof UniqueConstraintError ||
      error?.name === 'SequelizeUniqueConstraintError'
    ) {
      throw new AppError(
        'Ada data serupa yang baru dibuat bersamaan. Muat ulang validasi sebelum commit.',
        409,
        'IMPORT_CONCURRENT_CONFLICT'
      );
    }
    throw error;
  }
}
