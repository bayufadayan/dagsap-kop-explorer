import { cast, col, fn, Op, Transaction, where as sqlWhere } from 'sequelize';

import { db, sequelize } from '../../config/database.js';
import { assertReportScope } from '../../middlewares/authenticate.js';
import { AppError } from '../../shared/AppError.js';
import { canAccessOrigin, normalizeOrigin, originScopeWhere } from '../../shared/originScope.js';
import * as explorerRepository from './explorer.repository.js';

function decimalToCents(value) {
  const text = String(value ?? '0');
  if (!/^-?\d+(\.\d{1,2})?$/.test(text))
    throw new Error('Nilai DECIMAL database tidak valid');
  const negative = text.startsWith('-');
  const [whole, cents = ''] = (negative ? text.slice(1) : text).split('.');
  const amount = BigInt(whole) * 100n + BigInt(cents.padEnd(2, '0'));
  return negative ? -amount : amount;
}

function centsToDecimal(value) {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  return `${negative ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`;
}

export function serializeTransaction(model, actor) {
  const row = model.toJSON();
  return {
    id: row.id,
    report: row.report,
    transaction_date: row.transaction_date,
    period: row.period,
    record_type: row.record_type,
    pic_name: row.pic_name,
    department:
      row.department_id || (row.record_type === 'opening_balance' && row.department_name_snapshot)
      ? {
          id: row.department_id,
          name: row.department_name_snapshot || row.department?.name || '-',
        }
      : null,
    account:
      row.account_id ||
      (row.record_type === 'opening_balance' &&
        (row.account_code_snapshot || row.account_name_snapshot))
      ? {
          id: row.account_id,
          code: row.account_code_snapshot || row.account?.code || '',
          name: row.account_name_snapshot || row.account?.name || '',
        }
      : null,
    description: row.description,
    reference_no: row.reference_no,
    depo_cabang: row.depo_cabang,
    asal_kop: row.asal_kop,
    debit: String(row.debit),
    credit: String(row.credit),
    reported_balance: row.reported_balance === null ? null : String(row.reported_balance),
    version: row.version,
    origin_import_batch: row.origin_import_batch
      ? {
          id: row.origin_import_batch.id,
          label:
            actor.permissions.includes('imports.history.view') &&
            canAccessOrigin(actor, row.origin_import_batch.asal_kop)
              ? row.origin_import_batch.filename
              : 'Import',
          color: row.origin_import_batch.color,
        }
      : null,
    updated_at: row.updated_at,
    created_at: row.created_at,
  };
}

function viewFilters(actor) {
  return actor.accessType === 'share'
    ? actor.sharedView?.view_config?.filters || null
    : null;
}

function hasDetailFilters(filters = {}) {
  return (
    Boolean(Object.keys(filters.column_filters || {}).length) ||
    [
      'period',
      'department_id',
      'account_id',
      'record_type',
      'q',
      'date_from',
      'date_to',
      'depo_cabang',
    ].some((key) => filters[key])
  );
}

async function getReportBalanceSummary(actor, filters) {
  const fixed = viewFilters(actor);
  if (!filters.asal_kop || filters.asal_kop === '__belum_diisi__') return null;
  if (hasDetailFilters(filters) || hasDetailFilters(fixed || {})) return null;

  const reports = filters.report_id
    ? [await getReport(actor, filters.report_id)]
    : await getReports(actor, { year: filters.year, month: filters.month });
  if (reports.length !== 1) return null;

  const report = reports[0];
  const scopedWhere = await buildTransactionWhere(actor, {
    report_id: report.id,
    asal_kop: filters.asal_kop,
  });
  const [openings, totals, sources] = await Promise.all([
    explorerRepository.findOpeningBalance(scopedWhere),
    explorerRepository.summarize(scopedWhere),
    explorerRepository.findBalanceSources(scopedWhere),
  ]);
  if (openings.length !== 1 || sources.length !== 1) return null;
  const opening = openings[0];
  if (opening?.reported_balance === null || opening?.reported_balance === undefined)
    return null;

  const openingCents = decimalToCents(opening.reported_balance);
  const movementCents =
    decimalToCents(totals?.total_debit) - decimalToCents(totals?.total_credit);
  return {
    opening_balance: centsToDecimal(openingCents),
    ending_balance: centsToDecimal(openingCents + movementCents),
    ending_label: 'Saldo akhir hitung',
  };
}

// A shared Saved View restricts report metadata too, not only transaction rows.
// Avoid exposing report months that contain no transaction within the fixed view.
async function getSharedViewReportIds(actor) {
  if (!viewFilters(actor) && actor.originScope === null) return null;
  const visibleRows = await db.transactions.findAll({
    where: await buildTransactionWhere(actor, {}),
    attributes: ['report_id'],
    group: ['report_id'],
    raw: true,
  });
  return new Set(visibleRows.map((row) => row.report_id));
}

async function resolveReportWhere(actor, filters, transaction) {
  const reportWhere = {};
  if (actor.scopeType === 'report') reportWhere.id = actor.scopeReportId;
  if (filters.report_id) {
    assertReportScope(actor, filters.report_id);
    reportWhere.id = filters.report_id;
  }
  if (filters.year) reportWhere.year = filters.year;
  if (filters.month) reportWhere.month = filters.month;
  const fixed = viewFilters(actor);
  if (fixed?.year && reportWhere.year && Number(fixed.year) !== Number(reportWhere.year))
    return { report_id: { [Op.in]: [] } };
  if (
    fixed?.month &&
    reportWhere.month &&
    Number(fixed.month) !== Number(reportWhere.month)
  )
    return { report_id: { [Op.in]: [] } };
  if (fixed?.year) reportWhere.year = Number(fixed.year);
  if (fixed?.month) reportWhere.month = Number(fixed.month);
  if (Object.keys(reportWhere).length === 0) return {};
  const reports = await explorerRepository.findReports(reportWhere, transaction);
  return { report_id: { [Op.in]: reports.map((item) => item.id) } };
}

function filterConditions(filters) {
  const where = {};
  const columnNames = {
    transaction_date: 'transaction_date',
    period: 'period',
    pic_name: 'pic_name',
    department: 'department_name_snapshot',
    account: 'account_code_snapshot',
    description: 'description',
    reference_no: 'reference_no',
    debit: 'debit',
    credit: 'credit',
    reported_balance: 'reported_balance',
    depo_cabang: 'depo_cabang',
    asal_kop: 'asal_kop',
  };
  if (filters.column_filters) {
    where[Op.and] = Object.entries(filters.column_filters)
      .filter(([, filter]) => (typeof filter === 'string' ? filter : filter.value).trim())
      .map(([key, filter]) => {
        const operator = typeof filter === 'string' ? 'contains' : filter.operator;
        let term = (typeof filter === 'string' ? filter : filter.value).trim();
        if (['debit', 'credit', 'reported_balance'].includes(key)) {
          if (/^-?\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(term)) term = term.replace(/\./g, '');
          term = term.replace(',', '.');
          if (operator === 'equals' && /^-?\d+(\.\d{1,2})?$/.test(term)) {
            const [whole, decimals = ''] = term.split('.');
            term = `${whole}.${decimals.padEnd(2, '0')}`;
          }
        }
        const escaped = term.replace(/[\\%_]/g, '\\$&');
        const pattern = operator === 'equals' ? escaped
          : operator === 'startsWith' ? `${escaped}%`
          : operator === 'endsWith' ? `%${escaped}` : `%${escaped}%`;
        return sqlWhere(fn('COALESCE', cast(col(`transactions.${columnNames[key]}`), 'CHAR'), ''), {
          [operator === 'notContains' ? Op.notLike : Op.like]: pattern,
        });
      });
  }
  if (filters.period) where.period = filters.period;
  if (filters.department_id) where.department_id = filters.department_id;
  if (filters.account_id) where.account_id = filters.account_id;
  if (filters.asal_kop)
    where.asal_kop = filters.asal_kop === '__belum_diisi__' ? null : filters.asal_kop;
  if (filters.depo_cabang)
    where.depo_cabang =
      filters.depo_cabang === '__belum_diisi__' ? null : filters.depo_cabang;
  if (filters.record_type) where.record_type = filters.record_type;
  if (filters.date_from || filters.date_to) {
    where.transaction_date = {};
    if (filters.date_from) where.transaction_date[Op.gte] = filters.date_from;
    if (filters.date_to) where.transaction_date[Op.lte] = filters.date_to;
  }
  if (filters.q) {
    const term = `%${filters.q.replace(/[\\%_]/g, '\\$&')}%`;
    where[Op.or] = [
      'pic_name',
      'description',
      'reference_no',
      'account_code_snapshot',
      'account_name_snapshot',
      'department_name_snapshot',
      'depo_cabang',
    ].map((column) => ({
      [column]: { [Op.like]: term },
    }));
  }
  return where;
}

export async function buildTransactionWhere(actor, filters, transaction) {
  const reportScope = await resolveReportWhere(actor, filters, transaction);
  const conditions = [
    { deleted_at: null },
    reportScope,
    originScopeWhere(actor),
    filterConditions(filters),
  ];
  const fixed = viewFilters(actor);
  if (fixed) conditions.push(filterConditions(fixed));
  return { [Op.and]: conditions };
}

export async function getReports(actor, filters) {
  const fixed = viewFilters(actor);
  const where = {};
  if (actor.scopeType === 'report') where.id = actor.scopeReportId;
  if (filters.year) where.year = filters.year;
  if (filters.month) where.month = filters.month;
  if (fixed?.year && where.year && Number(fixed.year) !== Number(where.year)) return [];
  if (fixed?.month && where.month && Number(fixed.month) !== Number(where.month)) return [];
  if (fixed?.year) where.year = Number(fixed.year);
  if (fixed?.month) where.month = Number(fixed.month);
  const visibleReports = await getSharedViewReportIds(actor);
  if (visibleReports) {
    if (where.id && !visibleReports.has(where.id)) return [];
    if (!where.id) where.id = { [Op.in]: [...visibleReports] };
  }
  return explorerRepository.findReports(where);
}

export async function getReport(actor, reportId) {
  assertReportScope(actor, reportId);
  const report = await explorerRepository.findReport({ id: reportId });
  if (!report) throw new AppError('Laporan tidak ditemukan', 404, 'REPORT_NOT_FOUND');
  const fixed = viewFilters(actor);
  if (
    (fixed?.year && Number(fixed.year) !== report.year) ||
    (fixed?.month && Number(fixed.month) !== report.month)
  ) {
    throw new AppError('Laporan tidak ditemukan', 404, 'REPORT_NOT_FOUND');
  }
  const visibleReports = await getSharedViewReportIds(actor);
  if (visibleReports && !visibleReports.has(reportId))
    throw new AppError('Laporan tidak ditemukan', 404, 'REPORT_NOT_FOUND');
  return report;
}

function balanceGroupKey(row) {
  return JSON.stringify([row.report_id, normalizeOrigin(row.asal_kop)]);
}

function orderedMovements(rows, sourceRowNumbers) {
  return rows.map((row) => ({
    row,
    order: [
      row.transaction_date,
      new Date(row.origin_import_batch?.committed_at ?? row.created_at).getTime(),
      row.origin_import_batch_id ?? '',
      sourceRowNumbers.get(row.id) ?? Infinity,
      new Date(row.created_at).getTime(),
      row.id,
    ],
  })).sort((left, right) => {
    for (let index = 0; index < left.order.length; index += 1) {
      if (left.order[index] < right.order[index]) return -1;
      if (left.order[index] > right.order[index]) return 1;
    }
    return 0;
  });
}

async function getRunningBalances(actor, pageRows, transaction) {
  const balances = new Map();
  const pageGroups = Map.groupBy(pageRows.filter((row) => row.asal_kop?.trim()), balanceGroupKey);
  if (pageGroups.size === 0) return balances;

  const fixedOrigin = viewFilters(actor)?.asal_kop;
  if (fixedOrigin) {
    const groups = [...pageGroups.values()].map(([row]) => row);
    const scopeGaps = await explorerRepository.findRunningBalanceScopeGaps(groups, fixedOrigin, transaction);
    for (const group of scopeGaps) {
      const key = balanceGroupKey(group);
      for (const row of pageGroups.get(key) || []) {
        balances.set(row.id, { running_balance: null, running_balance_status: 'partial_scope' });
      }
      pageGroups.delete(key);
    }
    if (pageGroups.size === 0) return balances;
  }

  const scopeWhere = await buildTransactionWhere(actor, {}, transaction);
  const groups = [...pageGroups.values()].map(([row]) => row);
  const history = await explorerRepository.findRunningBalanceRows(scopeWhere, groups, transaction);
  const historyGroups = Map.groupBy(history, balanceGroupKey);
  const imported = history.filter((row) => row.origin_import_batch_id && row.record_type === 'transaction');
  const originalBatches = new Map(imported.map((row) => [row.id, row.origin_import_batch_id]));
  const sourceRowNumbers = new Map();
  const importRows = imported.length ? await explorerRepository.findOriginalImportRows(imported, transaction) : [];
  for (const item of importRows) {
    if (originalBatches.get(item.transaction_id) === item.import_batch_id && !sourceRowNumbers.has(item.transaction_id)) {
      sourceRowNumbers.set(item.transaction_id, item.row_number);
    }
  }

  for (const [key, visibleRows] of pageGroups) {
    const group = historyGroups.get(key) || [];
    const openings = group.filter((row) => row.record_type === 'opening_balance');
    const opening = openings[0];
    if (openings.length > 1 || opening?.reported_balance == null) {
      const status = openings.length > 1 ? 'multiple_openings' : 'missing_opening';
      for (const row of visibleRows) balances.set(row.id, { running_balance: null, running_balance_status: status });
      continue;
    }

    const visibleIds = new Set(visibleRows.map((row) => row.id));
    let cents = decimalToCents(opening.reported_balance);
    if (visibleIds.has(opening.id)) {
      balances.set(opening.id, { running_balance: centsToDecimal(cents), running_balance_status: 'calculated' });
    }
    for (const { row } of orderedMovements(group.filter((row) => row.record_type === 'transaction'), sourceRowNumbers)) {
      cents += decimalToCents(row.debit) - decimalToCents(row.credit);
      if (visibleIds.has(row.id)) {
        balances.set(row.id, { running_balance: centsToDecimal(cents), running_balance_status: 'calculated' });
      }
    }
  }
  return balances;
}

export async function getTransactions(actor, filters) {
  const partialScope = hasDetailFilters(viewFilters(actor) || {});
  const { count, rows, balances } = await sequelize.transaction(
    { isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ, readOnly: true },
    async (transaction) => {
      const where = await buildTransactionWhere(actor, filters, transaction);
      const { count, rows } = await explorerRepository.findTransactions(
        where,
        filters.page,
        filters.limit,
        filters.sort_by,
        filters.sort_order,
        transaction
      );
      return { count, rows, balances: partialScope ? new Map() : await getRunningBalances(actor, rows, transaction) };
    }
  );
  return {
    data: rows.map((row) => ({
      ...serializeTransaction(row, actor),
      ...(balances.get(row.id) ?? {
        running_balance: null,
        running_balance_status: partialScope ? 'partial_scope' : 'unknown_origin',
      }),
    })),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total: count,
      total_pages: Math.ceil(count / filters.limit),
    },
  };
}

export async function getTransaction(actor, transactionId) {
  const conditions = await buildTransactionWhere(actor, {});
  const transaction = await explorerRepository.findTransaction({
    [Op.and]: [conditions, { id: transactionId }],
  });
  if (!transaction)
    throw new AppError('Transaksi tidak ditemukan', 404, 'TRANSACTION_NOT_FOUND');
  return serializeTransaction(transaction, actor);
}

export async function getSummary(actor, filters) {
  const where = await buildTransactionWhere(actor, filters);
  if (filters.record_type === 'opening_balance') {
    return {
      transaction_count: 0,
      total_debit: '0.00',
      total_credit: '0.00',
      net_movement: '0.00',
      balance_summary: null,
    };
  }
  const [totals, sources] = await Promise.all([
    explorerRepository.summarize(where),
    actor.permissions.includes('imports.history.view')
      ? explorerRepository.findBalanceSources(where)
      : Promise.resolve([]),
  ]);
  const batchIds = sources.map((source) => source.origin_import_batch_id).filter(Boolean);
  const batches = batchIds.length
    ? await db.import_batches.findAll({
        where: { id: { [Op.in]: batchIds } },
        attributes: ['id', 'filename', 'asal_kop'],
      })
    : [];
  const debit = decimalToCents(totals?.total_debit);
  const credit = decimalToCents(totals?.total_credit);
  return {
    transaction_count: Number(totals?.transaction_count || 0),
    total_debit: centsToDecimal(debit),
    total_credit: centsToDecimal(credit),
    net_movement: centsToDecimal(debit - credit),
    balance_summary: await getReportBalanceSummary(actor, filters),
    source_files: batches.every((batch) => canAccessOrigin(actor, batch.asal_kop))
      ? batches.map((batch) => ({ id: batch.id, filename: batch.filename }))
      : [],
  };
}

export async function getOptions(actor, filters) {
  return explorerRepository.findFilterOptions(await buildTransactionWhere(actor, filters));
}
