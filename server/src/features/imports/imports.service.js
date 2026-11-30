import { createHash, randomUUID } from 'node:crypto';

import { Op } from 'sequelize';

import { db, sequelize } from '../../config/database.js';
import { assertReportScope } from '../../middlewares/authenticate.js';
import { AppError } from '../../shared/AppError.js';
import {
  assertOriginScope,
  canAccessOrigin,
  originScopeWhere,
} from '../../shared/originScope.js';
import { normalizeMasterName } from '../masters/masters.helper.js';
import { resolveActiveOrigin } from '../masters/originMaster.service.js';
import {
  classifyImportRow,
  flagUnassignedOriginMatch,
  indexUnassignedOrigins,
  normalizeText,
  transactionFingerprint,
} from './imports.fingerprint.js';
import {
  inspectPreviousPeriodBalance,
  inspectReconciliation,
  parseManualImportRows,
  parseOfficialWorkbook,
} from './imports.parser.js';

export function canMutateBatch(actor, batch) {
  if (!canAccessOrigin(actor, batch.asal_kop)) return false;
  if (actor.scopeType === 'report' && batch.report_id !== actor.scopeReportId) return false;
  if (actor.accessType === 'user') return batch.initiated_by_user_id === actor.userId;
  return (
    batch.initiated_by_share_link_id === actor.shareLinkId &&
    batch.access_session_id === actor.accessSessionId
  );
}

export function canAccessBatch(actor, batch) {
  if (!canAccessOrigin(actor, batch.asal_kop)) return false;
  if (actor.scopeType === 'report' && batch.report_id !== actor.scopeReportId) return false;
  if (actor.accessType === 'user') {
    return (
      actor.permissions.includes('imports.history.view') ||
      batch.initiated_by_user_id === actor.userId
    );
  }
  // Share links may only access draft sessions they created themselves.
  return (
    batch.initiated_by_share_link_id === actor.shareLinkId &&
    batch.access_session_id === actor.accessSessionId
  );
}

function colorFromId(id) {
  const palette = ['#337B66', '#477EAF', '#986A99', '#C58253', '#557F8A', '#98834C'];
  return palette[parseInt(id.slice(0, 2), 16) % palette.length];
}

export async function prepareOfficialImport(actor, file, fields) {
  fields = { ...fields, asal_kop: await resolveActiveOrigin(actor, fields.asal_kop) };
  assertOriginScope(actor, fields.asal_kop);
  if (
    !file ||
    !/\.xlsx?$/i.test(file.originalname) ||
    file.originalname.length > 255 ||
    file.size > 15 * 1024 * 1024
  ) {
    throw new AppError(
      'Gunakan file .xlsx atau .xls maksimal 8 MB',
      422,
      'INVALID_EXCEL_FILE'
    );
  }
  const sourceFile = createHash('sha256').update(file.buffer).digest('hex');
  let parsed;
  try {
    parsed = await parseOfficialWorkbook(file.buffer, fields);
  } catch (error) {
    throw new AppError(error.message || 'Excel gagal dibaca', 422, 'EXCEL_PARSE_ERROR');
  }
  const firstManualRow =
    Math.max(
      0,
      ...parsed.rows.map((row) => row.row_number),
      ...fields.row_adjustments.skipped_rows
    ) + 1;
  const manualRows = parseManualImportRows(
    fields.manual_rows || [],
    fields.report_year,
    fields.report_month,
    firstManualRow,
    true
  );
  parsed.rows.push(...manualRows);
  const branchMasters = await db.depo_cabang_masters.findAll({
    where: { is_active: true },
  });
  const branchNames = new Map();
  const canonicalNames = new Map(
    branchMasters.map((master) => [normalizeMasterName(master.name), master.name])
  );
  for (const master of branchMasters) {
    for (const name of [master.name, ...(master.aliases || [])]) {
      const key = normalizeMasterName(name);
      const matches = branchNames.get(key) || new Set();
      matches.add(master.name);
      branchNames.set(key, matches);
    }
  }
  const rowNumbers = new Set(parsed.rows.map((row) => row.row_number));
  const overrides = new Map();
  for (const item of fields.depo_overrides) {
    if (!rowNumbers.has(item.row_number))
      throw new AppError(
        'Baris pilihan Departemen tidak ditemukan',
        422,
        'INVALID_DEPO_ROW'
      );
    overrides.set(item.row_number, item.depo_cabang);
  }
  for (const row of parsed.rows) {
    const value = overrides.has(row.row_number)
      ? overrides.get(row.row_number)
      : row.depo_cabang;
    if (!value) {
      row.depo_cabang = '';
      continue;
    }
    const canonical = canonicalNames.get(normalizeMasterName(value));
    if (canonical) {
      row.depo_cabang = canonical;
      continue;
    }
    const matches = branchNames.get(normalizeMasterName(value));
    if (!matches) row.issues.push(`Departemen ${value} belum terdaftar`);
    else if (matches.size !== 1)
      row.issues.push(`Departemen ${value} ambigu; pilih dari master`);
    else row.depo_cabang = [...matches][0];
  }
  const report = await db.reports.findOne({
    where: { year: fields.report_year, month: fields.report_month },
  });
  if (actor.scopeType === 'report') {
    if (!report)
      throw new AppError(
        'Laporan berada di luar cakupan tautan',
        403,
        'IMPORT_OUT_OF_SCOPE'
      );
    assertReportScope(actor, report.id);
  }

  const previousYear =
    fields.report_month === 1 ? fields.report_year - 1 : fields.report_year;
  const previousMonth = fields.report_month === 1 ? 12 : fields.report_month - 1;
  const canReadPreviousReport =
    actor.scopeType !== 'report' && !(actor.accessType === 'share' && actor.sharedView);

  const [accounts, departments, picMappings, previousReport] = await Promise.all([
    db.accounts.findAll({ attributes: ['id', 'code', 'name', 'is_active'] }),
    db.departments.findAll({ attributes: ['id', 'name', 'normalized_name', 'is_active'] }),
    db.pic_mappings.findAll({
      attributes: ['id', 'normalized_name', 'department_id', 'is_active'],
    }),
    canReadPreviousReport
      ? db.reports.findOne({
          where: { year: previousYear, month: previousMonth },
          attributes: ['year', 'month', 'id'],
        })
      : null,
  ]);
  const accountsByCode = new Map(accounts.map((item) => [normalizeText(item.code), item]));
  const departmentsByName = new Map(
    departments.map((item) => [item.normalized_name, item])
  );
  const picNames = new Set(
    picMappings
      .filter((item) => item.is_active)
      .map((item) => `${item.department_id}:${item.normalized_name}`)
  );
  const currentIncludingUnassigned = report
    ? await db.transactions.findAll({
        where: {
          report_id: report.id,
          [Op.or]: [{ asal_kop: fields.asal_kop }, { asal_kop: null }],
          [Op.and]: [originScopeWhere(actor)],
          deleted_at: null,
        },
        attributes: [
          'id',
          'asal_kop',
          'record_type',
          'period',
          'debit',
          'credit',
          'version',
          'current_fingerprint',
          'revision_fingerprint',
          'origin_import_batch_id',
        ],
      })
    : [];
  const current = currentIncludingUnassigned.filter((item) => item.asal_kop !== null);
  const unassigned = currentIncludingUnassigned.filter((item) => item.asal_kop === null);
  if (currentIncludingUnassigned.length > 30000)
    throw new AppError('Laporan terlalu besar untuk inspector v1', 422, 'REPORT_TOO_LARGE');
  const seenInFile = new Map();
  const prepared = [];
  const sameFiles = await db.import_batches.findAll({
    where: { file_sha256: sourceFile, sheet_name: fields.sheet_name, status: 'committed' },
    attributes: ['id'],
  });
  const sameFileIds = new Set(sameFiles.map((item) => item.id));
  for (const row of parsed.rows) {
    const errors = [...row.issues];
    let account = null;
    let department = null;
    if (row.record_type === 'transaction') {
      account = accountsByCode.get(row.account_code);
      department = departmentsByName.get(normalizeMasterName(row.department_name));
      if (!row.account_code || !account)
        errors.push(`Akun ${row.account_code || '(kosong)'} belum terdaftar`);
      else if (!account.is_active) errors.push(`Akun ${row.account_code} nonaktif`);
      if (!row.department_name || !department)
        errors.push(`Divisi ${row.department_name || '(kosong)'} belum terdaftar`);
      else if (!department.is_active) errors.push(`Divisi ${row.department_name} nonaktif`);
      if (
        department?.is_active &&
        row.pic_name &&
        !picNames.has(`${department.id}:${normalizeMasterName(row.pic_name)}`)
      )
        errors.push(`PIC ${row.pic_name} belum terdaftar pada divisi ini`);
      if (
        account &&
        row.account_name &&
        normalizeText(account.name) !== normalizeText(row.account_name)
      ) {
        row.master_warning = {
          kind: 'account_name',
          account_code: row.account_code,
          from_excel: row.account_name,
          from_database: account.name,
          default_action: 'use_database',
        };
      }
    }
    row.department_id = department?.is_active ? department.id : null;
    row.account_id = account?.is_active ? account.id : null;
    row.account_name_snapshot = account?.name || row.account_name;
    row.department_name_snapshot = department?.name || row.department_name;
    row.issues = errors;
    if (!errors.length) {
      row.exact_fingerprint = transactionFingerprint(
        row,
        fields.report_year,
        fields.report_month
      );
      row.revision_fingerprint = transactionFingerprint(
        row,
        fields.report_year,
        fields.report_month,
        true
      );
    }
    prepared.push(row);
  }
  const exactHashes = [
    ...new Set(prepared.map((row) => row.exact_fingerprint).filter(Boolean)),
  ];
  const history = [];
  if (report && exactHashes.length) {
    for (let start = 0; start < exactHashes.length; start += 300) {
      const chunk = exactHashes.slice(start, start + 300);
      const revisions = await db.transaction_revisions.findAll({
        where: {
          [Op.or]: [
            { previous_fingerprint: { [Op.in]: chunk } },
            { new_fingerprint: { [Op.in]: chunk } },
          ],
        },
        attributes: ['transaction_id', 'previous_fingerprint', 'new_fingerprint'],
      });
      // Limit historical matching to this report (not cross-report lookalikes).
      const allowed = new Set(currentIncludingUnassigned.map((item) => item.id));
      history.push(...revisions.filter((item) => allowed.has(item.transaction_id)));
    }
  }

  const summaries = {
    new: 0,
    exact_duplicate: 0,
    historical_match: 0,
    period_candidate: 0,
    amount_candidate: 0,
    ambiguous: 0,
    invalid: 0,
  };
  const currentIds = new Set(current.map((item) => item.id));
  const currentHistory = history.filter((item) => currentIds.has(item.transaction_id));
  const unassignedIndex = indexUnassignedOrigins(unassigned, history);
  const items = prepared.map((row) => {
    let match = classifyImportRow(
      row,
      row.record_type === 'opening_balance' ? [] : current,
      row.record_type === 'opening_balance' ? [] : currentHistory,
      seenInFile
    );
    if (
      row.record_type === 'opening_balance' &&
      match.match_status === 'new' &&
      current.some(
        (item) =>
          item.record_type === 'opening_balance' &&
          sameFileIds.has(item.origin_import_batch_id)
      )
    )
      match = {
        match_status: 'ambiguous',
        matched_transaction_id: null,
        match_details: { source: 'same_source_file' },
      };
    if (row.record_type !== 'opening_balance')
      match = flagUnassignedOriginMatch(match, row, unassignedIndex);
    summaries[match.match_status]++;
    return { ...row, ...match };
  });
  const issueCounts = new Map();
  for (const row of items) {
    for (const issue of new Set(row.issues)) {
      issueCounts.set(issue, (issueCounts.get(issue) || 0) + 1);
    }
  }
  const issueSummaries = [...issueCounts]
    .map(([issue, count]) => ({ issue, count }))
    .sort(
      (left, right) => right.count - left.count || left.issue.localeCompare(right.issue)
    );
  const openingRows = parsed.rows.filter((row) => row.record_type === 'opening_balance');
  const previousPeriodBalanceCheck = inspectPreviousPeriodBalance(
    openingRows.length === 1 ? openingRows[0].reported_balance : null,
    [],
    previousReport
  );
  if (openingRows.length === 1)
    previousPeriodBalanceCheck.reason =
      'Saldo awal berlaku untuk masing-masing file; saldo antarfile tidak dibandingkan otomatis';
  if (!canReadPreviousReport && openingRows.length === 1) {
    previousPeriodBalanceCheck.reason =
      'Cakupan akses tidak mencakup laporan bulan sebelumnya';
  }
  if (openingRows.length > 1) {
    previousPeriodBalanceCheck.reason = 'File memiliki lebih dari satu baris saldo awal';
  }
  const reconciliation = inspectReconciliation(parsed.rows, parsed.footer);
  reconciliation.previous_period_balance_check = previousPeriodBalanceCheck;
  if (previousPeriodBalanceCheck.status === 'mismatch') {
    reconciliation.status = 'mismatch';
    reconciliation.reason = `${reconciliation.reason}. ${previousPeriodBalanceCheck.reason}`;
  }
  const id = randomUUID();
  const now = new Date();
  await sequelize.transaction(async (transaction) => {
    await db.import_batches.create(
      {
        id,
        report_id: report?.id || null,
        filename: file.originalname,
        asal_kop: fields.asal_kop,
        file_sha256: sourceFile,
        file_size_bytes: String(file.size),
        sheet_name: fields.sheet_name,
        header_row: fields.header_row,
        column_mapping: fields.column_mapping,
        status: 'review',
        validation_summary: {
          ...reconciliation,
          report_year: fields.report_year,
          report_month: fields.report_month,
          rows_summary: { ...summaries, manual: manualRows.length },
          footer_detected: Boolean(parsed.footer),
          row_adjustments: fields.row_adjustments,
        },
        reconciliation_status: reconciliation.status,
        total_rows: items.length,
        color: colorFromId(id),
        initiated_by_user_id: actor.userId || null,
        initiated_by_share_link_id: actor.shareLinkId || null,
        access_session_id: actor.accessSessionId,
        actor_label_snapshot: actor.actorLabel,
        created_at: now,
        updated_at: now,
      },
      { transaction }
    );
    for (let index = 0; index < items.length; index += 200) {
      await db.import_rows.bulkCreate(
        items.slice(index, index + 200).map((row) => ({
          id: randomUUID(),
          import_batch_id: id,
          row_number: row.row_number,
          row_type: row.issues.length ? 'invalid' : row.record_type,
          raw_data: row.raw_data,
          normalized_data: {
            ...row,
            raw_data: undefined,
            issues: undefined,
            match_details: undefined,
          },
          exact_fingerprint: row.exact_fingerprint || null,
          revision_fingerprint: row.revision_fingerprint || null,
          match_status: row.match_status,
          match_details: {
            ...(row.match_details || {}),
            ...(row.master_warning ? { master_warning: row.master_warning } : {}),
          },
          matched_transaction_id: row.matched_transaction_id || null,
          transaction_id: null,
          decision: 'pending',
          validation_issues: row.issues.length ? row.issues : null,
          created_at: now,
        })),
        { transaction }
      );
    }
  });
  return {
    batch_id: id,
    review_version: 1,
    status: 'review',
    report: { year: fields.report_year, month: fields.report_month },
    counts: { rows: items.length, manual: manualRows.length, ...summaries },
    issue_summaries: issueSummaries,
    reconciliation,
    master_conflicts_count: items.filter(
      (row) =>
        row.issues.some((issue) => /belum terdaftar|nonaktif/.test(issue)) ||
        row.master_warning
    ).length,
  };
}

export async function getImportDraft(actor, id) {
  const batch = await db.import_batches.findByPk(id);
  if (!batch || !canAccessBatch(actor, batch))
    throw new AppError('Import tidak ditemukan', 404, 'IMPORT_NOT_FOUND');
  return {
    id: batch.id,
    filename: batch.filename,
    status: batch.status,
    review_version: batch.review_version,
    report: batch.validation_summary
      ? {
          year: batch.validation_summary.report_year,
          month: batch.validation_summary.report_month,
        }
      : null,
    counts: batch.validation_summary?.rows_summary || {},
    reconciliation: batch.validation_summary?.status || batch.reconciliation_status,
    total_rows: batch.total_rows,
    created_at: batch.created_at,
  };
}

export async function getImportDraftRows(
  actor,
  id,
  page,
  limit,
  filter = 'all',
  issueMessage = ''
) {
  const batch = await db.import_batches.findByPk(id);
  if (!batch || !canAccessBatch(actor, batch))
    throw new AppError('Import tidak ditemukan', 404, 'IMPORT_NOT_FOUND');
  const where = { import_batch_id: id };
  const conditions = [];
  if (filter === 'manual') {
    conditions.push(
      sequelize.where(
        sequelize.fn(
          'JSON_UNQUOTE',
          sequelize.fn('JSON_EXTRACT', sequelize.col('normalized_data'), '$.source')
        ),
        'manual'
      )
    );
  } else if (filter === 'master_conflicts') {
    conditions.push({
      [Op.or]: [
        sequelize.where(
          sequelize.fn(
            'JSON_SEARCH',
            sequelize.col('validation_issues'),
            'one',
            '%belum terdaftar%'
          ),
          { [Op.ne]: null }
        ),
        sequelize.where(
          sequelize.fn(
            'JSON_SEARCH',
            sequelize.col('validation_issues'),
            'one',
            '%nonaktif%'
          ),
          { [Op.ne]: null }
        ),
        sequelize.where(
          sequelize.fn(
            'JSON_EXTRACT',
            sequelize.col('normalized_data'),
            '$.master_warning'
          ),
          { [Op.ne]: null }
        ),
      ],
    });
  } else if (filter !== 'all') {
    where.match_status = filter;
  }
  if (issueMessage) {
    conditions.push(
      sequelize.where(
        sequelize.fn(
          'JSON_CONTAINS',
          sequelize.col('validation_issues'),
          JSON.stringify(issueMessage)
        ),
        1
      )
    );
  }
  if (conditions.length) where[Op.and] = conditions;
  const result = await db.import_rows.findAndCountAll({
    where,
    order: [['row_number', 'ASC']],
    limit,
    offset: (page - 1) * limit,
  });
  const candidateIds = result.rows
    .filter((item) => ['period_candidate', 'amount_candidate'].includes(item.match_status))
    .map((item) => item.matched_transaction_id)
    .filter(Boolean);
  const candidates =
    candidateIds.length && batch.report_id
      ? await db.transactions.findAll({
          where: {
            id: { [Op.in]: candidateIds },
            report_id: batch.report_id,
            asal_kop: batch.asal_kop,
            deleted_at: null,
            [Op.and]: [originScopeWhere(actor)],
          },
          attributes: [
            'id',
            'report_id',
            'version',
            'transaction_date',
            'period',
            'description',
            'debit',
            'credit',
            'account_code_snapshot',
            'department_name_snapshot',
            'pic_name',
            'reference_no',
            'depo_cabang',
            'asal_kop',
            'reported_balance',
          ],
        })
      : [];
  const comparisonById = new Map(candidates.map((item) => [item.id, item]));
  return {
    rows: result.rows.map((item) => ({
      id: item.id,
      row_number: item.row_number,
      row_type: item.row_type,
      data: item.normalized_data,
      match_status: item.match_status,
      match_details: item.match_details,
      matched_transaction_id: item.matched_transaction_id,
      comparison:
        comparisonById.get(item.matched_transaction_id)?.version ===
        item.match_details?.expected_transaction_version
          ? comparisonById.get(item.matched_transaction_id)
          : null,
      issues: item.validation_issues || [],
    })),
    page,
    limit,
    total: result.count,
    total_pages: Math.ceil(result.count / limit),
  };
}

export async function cancelImportDraft(actor, id) {
  return sequelize.transaction(async (transaction) => {
    const batch = await db.import_batches.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!batch || !canMutateBatch(actor, batch))
      throw new AppError('Import tidak ditemukan', 404, 'IMPORT_NOT_FOUND');
    if (batch.status !== 'review')
      throw new AppError(
        'Hanya draft review yang dapat dibatalkan',
        409,
        'IMPORT_NOT_DRAFT'
      );
    await batch.update({ status: 'cancelled', updated_at: new Date() }, { transaction });
    return { id, status: 'cancelled' };
  });
}
