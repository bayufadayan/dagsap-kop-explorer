import { randomUUID } from 'node:crypto';

import { Op, UniqueConstraintError } from 'sequelize';

import { db, sequelize } from '../../config/database.js';
import { assertReportScope } from '../../middlewares/authenticate.js';
import { AppError } from '../../shared/AppError.js';
import {
  assertOriginScope,
  normalizeOrigin,
  originScopeWhere,
} from '../../shared/originScope.js';
import { getSessionActor } from '../access/session.service.js';
import {
  defaultRowDecision,
  validateRowDecision,
} from '../imports/imports.commitPolicy.js';
import {
  classifyImportRow,
  flagUnassignedOriginMatch,
  indexUnassignedOrigins,
  normalizeText,
  transactionFingerprint,
} from '../imports/imports.fingerprint.js';
import { parseAmount, parseManualImportRows } from '../imports/imports.parser.js';
import { nextKasbonNumber } from '../kasbon/kasbonNumber.js';
import {
  cleanMasterName,
  normalizeAccountCode,
  normalizeMasterName,
  snapshotMaster,
} from '../masters/masters.helper.js';
import { resolveActiveOrigin } from '../masters/originMaster.service.js';
import { assertInsertionContext } from './explorer.service.js';
import { snapshotTransaction } from './transactionEdit.service.js';
import { assertInsertionRows } from './transactionInsertion.service.js';
import { allocateAppendPosition, reserveInsertionPositions } from './transactionPosition.service.js';

function checkReportScope(actor, report) {
  if (actor.scopeType !== 'report') return;
  if (!report)
    throw new AppError(
      'Laporan berada di luar cakupan tautan',
      403,
      'TRANSACTION_OUT_OF_SCOPE'
    );
  assertReportScope(actor, report.id);
}

async function prepareManualRows(
  actor,
  input,
  report,
  transaction,
  lockTransactions = false
) {
  const [accounts, departments, picMappings, branches] = await Promise.all([
    db.accounts.findAll({
      attributes: ['id', 'code', 'name', 'is_active'],
      transaction,
    }),
    db.departments.findAll({
      attributes: ['id', 'name', 'normalized_name', 'is_active'],
      transaction,
    }),
    db.pic_mappings.findAll({
      attributes: ['department_id', 'normalized_name', 'is_active'],
      transaction,
    }),
    db.depo_cabang_masters.findAll({ transaction }),
  ]);
  const accountsByCode = new Map(
    accounts.map((item) => [normalizeAccountCode(item.code), item])
  );
  const departmentsByName = new Map(
    departments.map((item) => [normalizeMasterName(item.name), item])
  );
  const picsByKey = new Map(
    picMappings.map((item) => [`${item.department_id}:${item.normalized_name}`, item])
  );
  const prepared = parseManualImportRows(
    input.rows,
    input.report_year,
    input.report_month,
    1
  );
  const masterProposals = {
    accounts: new Map(),
    departments: new Map(),
    pics: new Map(),
    branches: new Map(),
  };
  const accountNameConflicts = new Set();
  const origins = new Map();

  for (const row of prepared) {
    const original = input.rows[row.row_number - 1];
    row.is_kasbon = original.is_kasbon || false;
    row.kasbon_amount = row.is_kasbon ? parseAmount(original.kasbon_amount) : null;
    if (row.is_kasbon) {
      row.issues = row.issues.filter((issue) => issue !== 'Debet dan kredit sama-sama nol');
      if (!original.kasbon_amount.trim() || row.kasbon_amount === null || row.kasbon_amount.startsWith('-'))
        row.issues.push('Jumlah kasbon tidak valid');
      if (row.debit !== '0.00' || row.credit !== '0.00' || row.reference_no)
        row.issues.push('Kasbon belum rilis harus bernilai nol dan tanpa nomor referensi');
    }
    row.master_issue = false;
    row.inactive_master = false;
    row.master_issues = [];
    row.master_refs = { accounts: [], departments: [], pics: [], branches: [] };
    row.field_errors = {};
    row.asal_kop = input.rows[row.row_number - 1].asal_kop || '';
    try {
      const key = normalizeOrigin(row.asal_kop);
      if (!origins.has(key))
        origins.set(key, resolveActiveOrigin(actor, row.asal_kop, transaction));
      row.asal_kop = await origins.get(key);
    } catch (error) {
      if (error.code !== 'ORIGIN_MASTER_REQUIRED') throw error;
      row.field_errors.asal_kop = error.message;
      row.issues.push(error.message);
    }
    if (row.record_type === 'opening_balance') {
      row.issues.push('Saldo awal ditambahkan melalui proses import Excel');
      continue;
    }

    if (row.debit === null || row.credit === null) {
      row.issues = row.issues.filter(
        (issue) =>
          issue !== 'Nominal tidak valid' && issue !== 'Debet dan kredit sama-sama terisi'
      );
      if (row.debit === null) {
        row.field_errors.debit = 'Debet tidak valid. Gunakan angka maksimal dua desimal.';
        row.issues.push(row.field_errors.debit);
      }
      if (row.credit === null) {
        row.field_errors.credit = 'Kredit tidak valid. Gunakan angka maksimal dua desimal.';
        row.issues.push(row.field_errors.credit);
      }
    }
    if (row.raw_data.reported_balance?.trim() && row.reported_balance === null) {
      row.issues = row.issues.filter((issue) => issue !== 'Nominal tidak valid');
      row.field_errors.reported_balance =
        'Saldo Excel tidak valid. Gunakan angka maksimal dua desimal.';
      row.issues.push(row.field_errors.reported_balance);
    }
    if (row.issues.includes('Debet dan kredit sama-sama nol')) {
      row.field_errors.debit = 'Isi salah satu nominal: Debet atau Kredit.';
      row.field_errors.credit = row.field_errors.debit;
    }
    if (row.issues.includes('Debet dan kredit sama-sama terisi')) {
      row.field_errors.debit = 'Kosongkan salah satu nominal: Debet atau Kredit.';
      row.field_errors.credit = row.field_errors.debit;
    }
    if (row.debit?.startsWith('-')) row.field_errors.debit = 'Debet tidak boleh negatif.';
    if (row.credit?.startsWith('-'))
      row.field_errors.credit = 'Kredit tidak boleh negatif.';
    if (row.issues.includes('Tanggal tidak valid'))
      row.field_errors.transaction_date = 'Tanggal tidak valid.';
    if (row.issues.includes('Tanggal di luar rentang laporan'))
      row.field_errors.transaction_date = 'Tanggal harus sesuai rentang laporan.';
    if (row.issues.includes('Periode wajib diisi'))
      row.field_errors.period = 'Periode wajib diisi.';
    if (row.issues.includes('Keterangan wajib diisi'))
      row.field_errors.description = 'Keterangan wajib diisi.';
    if (row.issues.length) continue;

    const accountKey = normalizeAccountCode(row.account_code);
    const departmentKey = normalizeMasterName(row.department_name);
    const account = accountsByCode.get(accountKey);
    const department = departmentsByName.get(departmentKey);

    if (!accountKey) {
      row.issues.push('Kode akun wajib diisi');
      row.field_errors.account_code = 'Kode akun wajib diisi.';
      row.master_issue = true;
    } else if (!account) {
      row.master_issue = true;
      row.account_code = accountKey;
      if (!row.account_name) {
        row.issues.push(
          `Nama akun untuk kode ${accountKey} wajib diisi agar akun dapat didaftarkan`
        );
        row.field_errors.account_name = 'Isi Nama akun untuk mendaftarkan kode baru.';
      } else if (accountNameConflicts.has(accountKey)) {
        row.issues.push(
          `Nama akun ${accountKey} berbeda antarbaris; samakan sebelum menyimpan`
        );
        row.field_errors.account_name =
          'Nama akun untuk kode ini harus sama di setiap baris.';
      } else {
        const proposal = masterProposals.accounts.get(accountKey);
        if (
          proposal &&
          normalizeMasterName(proposal.name) !== normalizeMasterName(row.account_name)
        ) {
          accountNameConflicts.add(accountKey);
          const issue = `Nama akun ${accountKey} berbeda antarbaris; samakan sebelum menyimpan`;
          for (const rowNumber of proposal.row_numbers) {
            const previousRow = prepared[rowNumber - 1];
            previousRow.issues.push(issue);
            previousRow.field_errors.account_name =
              'Nama akun untuk kode ini harus sama di setiap baris.';
            previousRow.master_refs.accounts = previousRow.master_refs.accounts.filter(
              (key) => key !== accountKey
            );
          }
          masterProposals.accounts.delete(accountKey);
          row.issues.push(issue);
          row.field_errors.account_name =
            'Nama akun untuk kode ini harus sama di setiap baris.';
        } else {
          if (proposal) proposal.row_numbers.push(row.row_number);
          else {
            masterProposals.accounts.set(accountKey, {
              key: accountKey,
              code: accountKey,
              name: cleanMasterName(row.account_name),
              row_number: row.row_number,
              row_numbers: [row.row_number],
            });
          }
          row.master_refs.accounts.push(accountKey);
          row.master_issues.push(`Akun ${accountKey} belum terdaftar`);
        }
      }
    } else if (!account.is_active) {
      row.issues.push(`Akun ${row.account_code} nonaktif`);
      row.field_errors.account_code = 'Akun ini nonaktif.';
      row.master_issue = true;
      row.inactive_master = true;
    } else {
      row.account_id = account.id;
      row.account_code = account.code;
      row.account_name_snapshot = account.name;
    }

    if (!departmentKey) {
      row.issues.push('Divisi wajib diisi');
      row.field_errors.department_name = 'Divisi wajib diisi.';
      row.master_issue = true;
    } else if (!department) {
      row.master_issue = true;
      masterProposals.departments.set(
        departmentKey,
        masterProposals.departments.get(departmentKey) || {
          key: departmentKey,
          name: cleanMasterName(row.department_name),
          row_number: row.row_number,
        }
      );
      row.master_refs.departments.push(departmentKey);
      row.master_issues.push(`Divisi ${row.department_name} belum terdaftar`);
    } else if (!department.is_active) {
      row.issues.push(`Divisi ${row.department_name} nonaktif`);
      row.field_errors.department_name = 'Divisi ini nonaktif.';
      row.master_issue = true;
      row.inactive_master = true;
    } else {
      row.department_id = department.id;
      row.department_name_snapshot = department.name;
    }

    if (row.pic_name && department?.is_active) {
      const picKey = normalizeMasterName(row.pic_name);
      const pic = picsByKey.get(`${department.id}:${picKey}`);
      if (!pic) {
        row.master_issue = true;
        const proposalKey = `${departmentKey}::${picKey}`;
        masterProposals.pics.set(
          proposalKey,
          masterProposals.pics.get(proposalKey) || {
            key: proposalKey,
            name: cleanMasterName(row.pic_name),
            department_name: department.name,
            row_number: row.row_number,
          }
        );
        row.master_refs.pics.push(proposalKey);
        row.master_issues.push(`PIC ${row.pic_name} belum terdaftar pada divisi ini`);
      } else if (!pic.is_active) {
        row.issues.push(`PIC ${row.pic_name} nonaktif pada divisi ini`);
        row.field_errors.pic_name = 'PIC ini nonaktif pada divisi tersebut.';
        row.master_issue = true;
        row.inactive_master = true;
      }
    } else if (row.pic_name && !department && departmentKey) {
      const picKey = normalizeMasterName(row.pic_name);
      const proposalKey = `${departmentKey}::${picKey}`;
      masterProposals.pics.set(
        proposalKey,
        masterProposals.pics.get(proposalKey) || {
          key: proposalKey,
          name: cleanMasterName(row.pic_name),
          department_name: cleanMasterName(row.department_name),
          row_number: row.row_number,
        }
      );
      row.master_refs.pics.push(proposalKey);
      row.master_issue = true;
      row.master_issues.push(`PIC ${row.pic_name} belum terdaftar pada divisi ini`);
    }

    if (row.depo_cabang) {
      const branchKey = normalizeMasterName(row.depo_cabang);
      const direct = branches.find((item) => normalizeMasterName(item.name) === branchKey);
      const matches = direct
        ? [direct]
        : branches.filter((item) =>
            (item.aliases || []).some((alias) => normalizeMasterName(alias) === branchKey)
          );
      if (matches.length > 1) {
        row.field_errors.depo_cabang =
          'Nama lain cocok dengan beberapa Departemen. Pilih nama utama.';
        row.issues.push(row.field_errors.depo_cabang);
      } else if (matches.length && !matches[0].is_active) {
        row.field_errors.depo_cabang = 'Departemen ini nonaktif.';
        row.issues.push(row.field_errors.depo_cabang);
        row.inactive_master = true;
      } else if (!matches.length) {
        masterProposals.branches.set(branchKey, {
          key: branchKey,
          name: cleanMasterName(row.depo_cabang),
          row_number: row.row_number,
        });
        row.master_refs.branches.push(branchKey);
        row.master_issue = true;
        row.master_issues.push(`Departemen ${row.depo_cabang} belum terdaftar`);
      } else row.depo_cabang = matches[0].name;
    }

    if (!row.issues.length) {
      row.exact_fingerprint = transactionFingerprint(
        row,
        input.report_year,
        input.report_month
      );
      row.revision_fingerprint = transactionFingerprint(
        row,
        input.report_year,
        input.report_month,
        true
      );
    }
  }

  const currentOptions = {
    where: { report_id: report?.id || null, deleted_at: null, ...originScopeWhere(actor) },
    attributes: [
      'id',
      'transaction_date',
      'record_type',
      'asal_kop',
      'period',
      'description',
      'debit',
      'credit',
      'version',
      'current_fingerprint',
      'revision_fingerprint',
    ],
    transaction,
  };
  const current = report
    ? await db.transactions.findAll({
        ...currentOptions,
        ...(lockTransactions && transaction ? { lock: transaction.LOCK.UPDATE } : {}),
      })
    : [];
  const activeIds = new Set(current.map((item) => item.id));
  const exactHashes = [
    ...new Set(prepared.map((row) => row.exact_fingerprint).filter(Boolean)),
  ];
  const history =
    activeIds.size && exactHashes.length
      ? (
          await db.transaction_revisions.findAll({
            where: {
              [Op.or]: [
                { previous_fingerprint: { [Op.in]: exactHashes } },
                { new_fingerprint: { [Op.in]: exactHashes } },
              ],
            },
            attributes: ['transaction_id', 'previous_fingerprint', 'new_fingerprint'],
            transaction,
          })
        ).filter((item) => activeIds.has(item.transaction_id))
      : [];
  const seenByOrigin = new Map();
  const unassignedIndex = indexUnassignedOrigins(
    current.filter((item) => !item.asal_kop),
    history
  );
  const reviewRows = prepared.map((row) => {
    const origin = normalizeText(row.asal_kop);
    const sameOrigin = current.filter((item) => normalizeText(item.asal_kop) === origin);
    const originIds = new Set(sameOrigin.map((item) => item.id));
    if (!seenByOrigin.has(origin)) seenByOrigin.set(origin, new Map());
    let match = row.is_kasbon && !row.issues.length ? { match_status: 'new', matched_transaction_id: null, match_details: null } : classifyImportRow(
      row,
      sameOrigin,
      history.filter((item) => originIds.has(item.transaction_id)),
      seenByOrigin.get(origin)
    );
    if (origin && !row.is_kasbon) match = flagUnassignedOriginMatch(match, row, unassignedIndex);
    const matched = current.find((item) => item.id === match.matched_transaction_id);
    const status = match.match_status;
    const defaultDecision =
      status === 'invalid' || status === 'ambiguous'
        ? 'pending'
        : defaultRowDecision(status);
    return {
      row_number: row.row_number,
      status,
      issues: row.issues,
      field_errors: row.field_errors,
      master_issues: row.master_issues,
      master_issue: row.master_issue,
      inactive_master: row.inactive_master,
      master_refs: row.master_refs,
      match_details: match.match_details,
      matched_transaction: matched
        ? {
            id: matched.id,
            transaction_date: matched.transaction_date,
            period: matched.period,
            description: matched.description,
            debit: String(matched.debit),
            credit: String(matched.credit),
            version: matched.version,
          }
        : null,
      default_decision: defaultDecision === 'keep_database' ? 'skip' : defaultDecision,
    };
  });
  return {
    prepared,
    current,
    reviewRows,
    master_proposals: Object.fromEntries(
      Object.entries(masterProposals).map(([type, records]) => [
        type,
        [...records.values()],
      ])
    ),
  };
}

export async function validateManualTransactions(actor, input) {
  for (const row of input.rows) assertOriginScope(actor, row.asal_kop);
  const report = await db.reports.findOne({
    where: { year: input.report_year, month: input.report_month },
  });
  checkReportScope(actor, report);
  const { reviewRows, master_proposals, prepared } = await prepareManualRows(actor, input, report);
  if (input.insertion) {
    await sequelize.transaction({ readOnly: true }, async (transaction) => {
      const context = await assertInsertionContext(actor, input.insertion, report, transaction);
      for (const row of prepared) {
        const review = reviewRows[row.row_number - 1];
        const invalidDate = !row.transaction_date || row.transaction_date < context.gap.min_date || row.transaction_date > context.gap.max_date;
        const invalidOrigin = normalizeOrigin(row.asal_kop) !== normalizeOrigin(context.above.asal_kop);
        if (!invalidDate && !invalidOrigin) continue;
        const message = 'Tanggal atau Asal KOP tidak sesuai posisi sisipan.';
        review.status = 'invalid';
        review.default_decision = 'pending';
        review.issues.push(message);
        if (invalidDate) review.field_errors.transaction_date = message;
        if (invalidOrigin) review.field_errors.asal_kop = message;
      }
    });
  }
  return {
    report: { year: input.report_year, month: input.report_month },
    can_overwrite: !input.insertion && actor.permissions.includes('transactions.overwrite'),
    can_manage_masters:
      actor.permissions.includes('masters.manage') && actor.scopeType !== 'report',
    rows: reviewRows,
    master_proposals,
  };
}

function getRowDecisions(input) {
  if (input.decisions.length !== input.rows.length)
    throw new AppError(
      'Setiap baris harus memiliki keputusan',
      422,
      'INVALID_TRANSACTION_DECISIONS'
    );
  const decisions = new Map(input.decisions.map((item) => [item.row_number, item]));
  if (
    decisions.size !== input.decisions.length ||
    input.rows.some((_, index) => !decisions.has(index + 1))
  ) {
    throw new AppError(
      'Keputusan baris tidak lengkap atau berulang',
      422,
      'INVALID_TRANSACTION_DECISIONS'
    );
  }
  return decisions;
}

function validateDecision(actor, row, choice) {
  if (choice.decision === 'skip') return;
  const match = {
    matched_transaction_id:
      row.match_details?.candidates?.length === 1
        ? row.match_details.candidates[0]
        : row.matched_transaction?.id,
    match_details: row.match_details,
  };
  if (row.status === 'invalid')
    throw new AppError(
      `Baris ${row.row_number} belum valid. Perbaiki atau lewati baris ini.`,
      422,
      'INVALID_TRANSACTION_ROW'
    );
  validateRowDecision(row.status, choice.decision, match);
  if (choice.decision === 'overwrite') {
    if (!actor.permissions.includes('transactions.overwrite'))
      throw new AppError('Izin overwrite tidak tersedia', 403, 'FORBIDDEN');
    if (
      !row.matched_transaction ||
      choice.expected_transaction_version !== row.matched_transaction.version
    ) {
      throw new AppError(
        `Baris ${row.row_number}: transaksi berubah. Validasi ulang sebelum menimpa.`,
        409,
        'TRANSACTION_VERSION_CONFLICT'
      );
    }
    if (!choice.reason || choice.reason.trim().length < 3)
      throw new AppError(
        `Baris ${row.row_number}: alasan overwrite minimal 3 karakter`,
        422,
        'TRANSACTION_OVERWRITE_REASON_REQUIRED'
      );
  }
}

function transactionPayload(row) {
  return {
    transaction_date: row.transaction_date,
    period: row.period,
    record_type: 'transaction',
    pic_name: row.pic_name || null,
    department_id: row.department_id,
    department_name_snapshot: row.department_name_snapshot,
    account_id: row.account_id,
    account_code_snapshot: row.account_code,
    account_name_snapshot: row.account_name_snapshot,
    description: row.description,
    reference_no: row.reference_no || null,
    debit: row.debit,
    credit: row.credit,
    depo_cabang: row.depo_cabang || null,
    asal_kop: row.asal_kop || null,
  };
}

async function logManualCreation(actor, record, now, transaction, insertion, kasbon) {
  const after = snapshotTransaction(record);
  if (kasbon) {
    after.kasbon_amount = kasbon.amount;
    after.kasbon_sequence = kasbon.sequence;
    after.kasbon_number = kasbon.number;
    after.kasbon_realized_at = kasbon.realized_at;
  }
  if (insertion) after.insertion = { above_id: insertion.above_id, below_id: insertion.below_id, ledger_position: record.ledger_position };
  await db.transaction_revisions.create(
    {
      id: randomUUID(),
      transaction_id: record.id,
      version: 1,
      action: 'create',
      source: 'web',
      before_data: null,
      after_data: after,
      previous_fingerprint: null,
      new_fingerprint: record.current_fingerprint,
      import_row_id: null,
      access_session_id: actor.accessSessionId,
      actor_label_snapshot: actor.actorLabel,
      compensates_revision_id: null,
      reason: null,
      created_at: now,
    },
    { transaction }
  );
}

async function logManualMasterCreation(actor, type, record, now, transaction) {
  const entityTypes = {
    accounts: ['account', 'accounts'],
    departments: ['department', 'departments'],
    pics: ['pic_mapping', 'pic-mappings'],
    branches: ['depo_cabang', 'depo-cabang'],
  };
  const [entityType, snapshotType] = entityTypes[type];
  const after = snapshotMaster(snapshotType, record);
  await db.master_revisions.create(
    {
      id: randomUUID(),
      entity_type: entityType,
      entity_id: record.id,
      version: after.version,
      action: 'create',
      source: 'web',
      before_data: null,
      after_data: after,
      import_batch_id: null,
      import_row_id: null,
      access_session_id: actor.accessSessionId,
      actor_label_snapshot: actor.actorLabel,
      compensates_revision_id: null,
      reason: null,
      created_at: now,
    },
    { transaction }
  );
}

function getRequiredManualMasters(actor, input, proposals, reviewRows, decisions) {
  const types = ['accounts', 'departments', 'pics', 'branches'];
  const approved = {};
  const proposalMaps = {};
  const required = Object.fromEntries(types.map((type) => [type, new Set()]));

  for (const type of types) {
    const values = input.approved_masters[type];
    approved[type] = new Set(values);
    proposalMaps[type] = new Map(proposals[type].map((item) => [item.key, item]));
    if (approved[type].size !== values.length)
      throw new AppError(
        'Usulan master dipilih lebih dari sekali',
        422,
        'INVALID_MASTER_APPROVAL'
      );
    if ([...approved[type]].some((key) => !proposalMaps[type].has(key)))
      throw new AppError(
        'Usulan master berubah. Validasi ulang sebelum menyimpan.',
        409,
        'MANUAL_MASTER_REVIEW_STALE'
      );
  }

  for (const row of reviewRows) {
    const choice = decisions.get(row.row_number);
    if (!choice || choice.decision === 'skip') continue;
    for (const type of types) {
      for (const key of row.master_refs[type]) required[type].add(key);
    }
  }

  const requiresMasterChanges = types.some((type) => required[type].size > 0);
  const canManageMasters =
    actor.permissions.includes('masters.manage') && actor.scopeType !== 'report';
  if (
    (requiresMasterChanges || types.some((type) => approved[type].size > 0)) &&
    !canManageMasters
  ) {
    throw new AppError(
      'Pendaftaran master memerlukan izin Kelola master',
      403,
      'FORBIDDEN'
    );
  }

  for (const type of types) {
    for (const key of required[type]) {
      if (!approved[type].has(key)) {
        const proposal = proposalMaps[type].get(key);
        const name = proposal?.code || proposal?.name || key;
        throw new AppError(
          `Setujui pendaftaran master ${name} sebelum menyimpan transaksi`,
          422,
          'MANUAL_MASTER_APPROVAL_REQUIRED'
        );
      }
    }
  }

  return required;
}

async function createRequiredManualMasters(actor, required, proposals, now, transaction) {
  try {
    for (const item of proposals.branches) {
      if (!required.branches.has(item.key)) continue;
      const record = await db.depo_cabang_masters.create(
        {
          id: randomUUID(),
          name: cleanMasterName(item.name),
          normalized_name: item.key,
          aliases: [],
          is_active: true,
          version: 1,
          created_at: now,
          updated_at: now,
        },
        { transaction }
      );
      await logManualMasterCreation(actor, 'branches', record, now, transaction);
    }
    for (const item of proposals.departments) {
      if (!required.departments.has(item.key)) continue;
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
      await logManualMasterCreation(actor, 'departments', record, now, transaction);
    }

    for (const item of proposals.accounts) {
      if (!required.accounts.has(item.key)) continue;
      const record = await db.accounts.create(
        {
          id: randomUUID(),
          code: item.code,
          name: cleanMasterName(item.name),
          is_active: true,
          version: 1,
          created_at: now,
          updated_at: now,
        },
        { transaction }
      );
      await logManualMasterCreation(actor, 'accounts', record, now, transaction);
    }

    if (required.pics.size) {
      const departments = await db.departments.findAll({ transaction });
      const departmentsByName = new Map(
        departments.map((item) => [normalizeMasterName(item.name), item])
      );
      for (const item of proposals.pics) {
        if (!required.pics.has(item.key)) continue;
        const department = departmentsByName.get(normalizeMasterName(item.department_name));
        if (!department?.is_active)
          throw new AppError(
            `Divisi untuk PIC ${item.name} belum aktif atau belum disetujui`,
            422,
            'MANUAL_PIC_DEPARTMENT_REQUIRED'
          );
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
        await logManualMasterCreation(actor, 'pics', record, now, transaction);
      }
    }
  } catch (error) {
    if (
      error instanceof UniqueConstraintError ||
      error?.name === 'SequelizeUniqueConstraintError'
    )
      throw new AppError(
        'Master baru sudah terdaftar. Validasi ulang sebelum menyimpan transaksi.',
        409,
        'MANUAL_MASTER_CONFLICT'
      );
    throw error;
  }
}

export async function createTransactions(actor, input) {
  for (const row of input.rows) assertOriginScope(actor, row.asal_kop);
  const decisions = getRowDecisions(input);
  const hasWriteDecision = input.decisions.some((item) =>
    ['insert', 'insert_as_new', 'overwrite'].includes(item.decision)
  );
  return sequelize.transaction(async (transaction) => {
    let report = await db.reports.findOne({
      where: { year: input.report_year, month: input.report_month },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    checkReportScope(actor, report);
    if (input.insertion && actor.accessType === 'share') {
      const session = await db.access_sessions.findByPk(actor.accessSessionId, { transaction, lock: transaction.LOCK.UPDATE });
      const refreshed = await getSessionActor(session, false, transaction);
      if (!refreshed || refreshed.accessType !== 'share' || refreshed.shareLinkId !== actor.shareLinkId || !refreshed.permissions.includes('transactions.create'))
        throw new AppError('Posisi sisipan berubah. Muat ulang tabel dan pilih posisi lagi.', 409, 'INSERTION_POSITION_CHANGED');
      actor = refreshed;
      checkReportScope(actor, report);
      for (const row of input.rows) assertOriginScope(actor, row.asal_kop);
    }
    const insertionContext = input.insertion ? await assertInsertionContext(actor, input.insertion, report, transaction) : null;
    if (insertionContext && input.decisions.some((choice) => choice.decision === 'overwrite'))
      throw new AppError('Sisip transaksi tidak mendukung overwrite.', 422, 'INVALID_INSERTION_DECISION');
    const now = new Date();
    if (!report && hasWriteDecision) {
      report = await db.reports.create(
        {
          id: randomUUID(),
          year: input.report_year,
          month: input.report_month,
          created_at: now,
          updated_at: now,
        },
        { transaction }
      );
    }

    const initialReview = await prepareManualRows(actor, input, report, transaction, true);
    if (insertionContext) assertInsertionRows(initialReview.prepared.filter((row) => decisions.get(row.row_number)?.decision !== 'skip'), insertionContext.gap, insertionContext.above.asal_kop);
    const initialReviewByRow = new Map(
      initialReview.reviewRows.map((row) => [row.row_number, row])
    );
    for (const [rowNumber, choice] of decisions) {
      validateDecision(actor, initialReviewByRow.get(rowNumber), choice);
    }

    const requiredMasters = getRequiredManualMasters(
      actor,
      input,
      initialReview.master_proposals,
      initialReview.reviewRows,
      decisions
    );
    await createRequiredManualMasters(
      actor,
      requiredMasters,
      initialReview.master_proposals,
      now,
      transaction
    );

    const { prepared, current, reviewRows } = await prepareManualRows(
      actor,
      input,
      report,
      transaction,
      true
    );
    const reviewByRow = new Map(reviewRows.map((row) => [row.row_number, row]));
    for (const [rowNumber, choice] of decisions) {
      validateDecision(actor, reviewByRow.get(rowNumber), choice);
    }

    const totals = { inserted: 0, updated: 0, skipped: 0 };
    const insertedTransactionIds = [];
    const positions = new Map();
    if (insertionContext) {
      const selected = prepared.filter((row) => decisions.get(row.row_number)?.decision !== 'skip');
      for (const [date, groupRows] of Map.groupBy(selected, (row) => row.transaction_date)) {
        const group = { report_id: report.id, asal_kop: insertionContext.above.asal_kop, transaction_date: date };
        const start = date === insertionContext.above.transaction_date
          ? (BigInt(insertionContext.above.ledger_position) + 1n).toString()
          : date === insertionContext.below.transaction_date
            ? insertionContext.below.ledger_position
            : await allocateAppendPosition(group, transaction);
        const reserved = await reserveInsertionPositions({ ...group, start_position: start, count: groupRows.length }, transaction);
        groupRows.forEach((row, index) => positions.set(row.row_number, reserved[index]));
      }
    }
    const existingById = new Map(current.map((item) => [item.id, item]));
    for (const row of prepared) {
      const choice = decisions.get(row.row_number);
      const review = reviewByRow.get(row.row_number);
      if (choice.decision === 'skip') {
        totals.skipped++;
        continue;
      }
      if (choice.decision === 'overwrite') {
        if (row.is_kasbon) throw new AppError('Kasbon tidak dapat menimpa transaksi.', 422, 'KASBON_OVERWRITE_FORBIDDEN');
        const target = existingById.get(review.matched_transaction?.id);
        if (!target || target.version !== choice.expected_transaction_version)
          throw new AppError(
            `Baris ${row.row_number}: transaksi berubah. Validasi ulang sebelum menimpa.`,
            409,
            'TRANSACTION_VERSION_CONFLICT'
          );
        if (await db.kasbons.findOne({ where: { transaction_id: target.id, deleted_at: null }, transaction }))
          throw new AppError('Transaksi kasbon tidak dapat ditimpa; edit melalui detail transaksi.', 422, 'KASBON_OVERWRITE_FORBIDDEN');
        const before = snapshotTransaction(target);
        const payload = transactionPayload(row);
        if (target.transaction_date !== payload.transaction_date || normalizeOrigin(target.asal_kop) !== normalizeOrigin(payload.asal_kop)) {
          payload.ledger_position = await allocateAppendPosition({ report_id: report.id, asal_kop: payload.asal_kop, transaction_date: payload.transaction_date }, transaction);
        }
        const currentFingerprint = row.exact_fingerprint;
        const nowVersion = target.version + 1;
        await target.update(
          {
            ...payload,
            reported_balance: row.reported_balance ?? before.reported_balance,
            current_fingerprint: currentFingerprint,
            revision_fingerprint: row.revision_fingerprint,
            version: nowVersion,
            updated_at: now,
          },
          { transaction }
        );
        const after = snapshotTransaction(target);
        await db.transaction_revisions.create(
          {
            id: randomUUID(),
            transaction_id: target.id,
            version: after.version,
            action: 'overwrite',
            source: 'web',
            before_data: before,
            after_data: after,
            previous_fingerprint: before.current_fingerprint,
            new_fingerprint: currentFingerprint,
            import_row_id: null,
            access_session_id: actor.accessSessionId,
            actor_label_snapshot: actor.actorLabel,
            compensates_revision_id: null,
            reason: choice.reason.trim(),
            created_at: now,
          },
          { transaction }
        );
        totals.updated++;
        continue;
      }

      if (!report) throw new AppError('Laporan tidak ditemukan', 409, 'REPORT_NOT_FOUND');
      const record = await db.transactions.create(
        {
          id: randomUUID(),
          report_id: report.id,
          ledger_position: positions.get(row.row_number) ?? await allocateAppendPosition({ report_id: report.id, asal_kop: row.asal_kop, transaction_date: row.transaction_date }, transaction),
          ...transactionPayload(row),
          reported_balance: row.reported_balance,
          initial_fingerprint: row.exact_fingerprint,
          current_fingerprint: row.exact_fingerprint,
          revision_fingerprint: row.revision_fingerprint,
          fingerprint_scheme: 1,
          version: 1,
          origin_import_batch_id: null,
          created_at: now,
          updated_at: now,
        },
        { transaction }
      );
      let kasbonAudit = null;
      if (row.is_kasbon) {
        const transactions = await db.transactions.findAll({ where: { report_id: report.id, deleted_at: null }, attributes: ['id', 'asal_kop'], transaction, lock: transaction.LOCK.UPDATE });
        const ids = transactions.filter((item) => normalizeOrigin(item.asal_kop) === normalizeOrigin(row.asal_kop)).map((item) => item.id);
        const active = await db.kasbons.findAll({ where: { deleted_at: null, transaction_id: { [Op.in]: ids } }, transaction, lock: transaction.LOCK.UPDATE });
        const sequences = active.map((item) => item.sequence);
        const { sequence, number } = nextKasbonNumber(report.year, report.month, sequences);
        await db.kasbons.create({ id: randomUUID(), transaction_id: record.id, sequence, amount: row.kasbon_amount, created_at: now, updated_at: now }, { transaction });
        kasbonAudit = { sequence, number, amount: row.kasbon_amount, realized_at: null };
      }
      await logManualCreation(actor, record, now, transaction, input.insertion, kasbonAudit);
      insertedTransactionIds.push(record.id);
      totals.inserted++;
    }

    return {
      ...totals,
      inserted_transaction_ids: insertedTransactionIds,
      masters_created: {
        accounts: requiredMasters.accounts.size,
        departments: requiredMasters.departments.size,
        pics: requiredMasters.pics.size,
        branches: requiredMasters.branches.size,
      },
      report: { year: input.report_year, month: input.report_month },
    };
  });
}
