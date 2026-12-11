import { cast, col, fn, Op, Transaction, where as sqlWhere } from 'sequelize';

import { db, sequelize } from '../../config/database.js';
import { assertReportScope } from '../../middlewares/authenticate.js';
import { AppError } from '../../shared/AppError.js';
import { canAccessOrigin, normalizeOrigin, originScopeWhere } from '../../shared/originScope.js';
import * as explorerRepository from './explorer.repository.js';
import { intersectReportMonths } from './reportMonths.js';
import { findInsertionGaps } from './transactionInsertion.service.js';
import { compareTransactionOrder, getSourceDateOrderMismatches } from './transactionOrder.js';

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
    kasbon: row.kasbon ? { id: row.kasbon.id, realized_at: row.kasbon.realized_at } : null,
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
      'department_ids', 'account_ids', 'depo_cabangs', 'record_types',
    ].some((key) => Array.isArray(filters[key]) ? filters[key].length : filters[key])
  );
}

async function getReportBalanceSummary(actor, filters) {
  const fixed = viewFilters(actor);
  if (filters.months?.length > 1) return null;
  if (!filters.asal_kop || filters.asal_kop === '__belum_diisi__') return null;
  if (hasDetailFilters(filters) || hasDetailFilters(fixed || {})) return null;

  const reports = filters.report_id
    ? [await getReport(actor, filters.report_id)]
    : await getReports(actor, { year: filters.year, month: filters.month, months: filters.months });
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
  const fixed = viewFilters(actor);
  if (fixed?.year && reportWhere.year && Number(fixed.year) !== Number(reportWhere.year))
    return { report_id: { [Op.in]: [] } };
  if (fixed?.year) reportWhere.year = Number(fixed.year);
  const months = intersectReportMonths(filters, fixed || {});
  if (months) reportWhere.month = { [Op.in]: months };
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
    account_name: 'account_name_snapshot',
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
  for (const [key, column, nullable] of [
    ['department_ids', 'department_id', false], ['account_ids', 'account_id', false],
    ['asal_kops', 'asal_kop', true], ['depo_cabangs', 'depo_cabang', true],
    ['record_types', 'record_type', false],
  ]) {
    const values = filters[key];
    if (!values?.length) continue;
    const hasNull = nullable && values.includes('__belum_diisi__');
    const selected = values.filter((value) => value !== '__belum_diisi__');
    const condition = hasNull ? { [Op.or]: [{ [Op.in]: selected }, { [Op.is]: null }] } : { [Op.in]: selected };
    if (where[column] !== undefined) {
      where[Op.and] ||= [];
      where[Op.and].push({ [column]: condition });
    } else where[column] = condition;
  }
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
  if (fixed?.year && where.year && Number(fixed.year) !== Number(where.year)) return [];
  if (fixed?.year) where.year = Number(fixed.year);
  const months = intersectReportMonths(filters, fixed || {});
  if (months) where.month = { [Op.in]: months };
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
    || (fixed?.months?.length && !fixed.months.map(Number).includes(report.month))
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

async function getRunningBalances(actor, pageRows, transaction) {
  const balances = new Map();
  const pageGroups = Map.groupBy(pageRows.filter((row) => row.asal_kop?.trim()), balanceGroupKey);
  if (pageGroups.size === 0) return balances;

  const fixedFilters = viewFilters(actor);
  const fixedOrigin = fixedFilters?.asal_kop || (fixedFilters?.asal_kops?.length ? fixedFilters.asal_kops : null);
  if (fixedOrigin) {
    const groups = [...pageGroups.values()].map(([row]) => row);
    const scopeGaps = await explorerRepository.findRunningBalanceScopeGaps(groups, fixedOrigin, transaction);
    for (const group of scopeGaps) {
      const key = balanceGroupKey(group);
      for (const row of pageGroups.get(key) || []) {
        balances.set(row.id, {
          running_balance: null,
          running_balance_status: 'partial_scope',
          source_date_order_mismatch: null,
        });
      }
      pageGroups.delete(key);
    }
    if (pageGroups.size === 0) return balances;
  }

  const scopeWhere = await buildTransactionWhere(actor, {}, transaction);
  const groups = [...pageGroups.values()].map(([row]) => row);
  const history = await explorerRepository.findRunningBalanceRows(scopeWhere, groups, transaction);
  const historyGroups = Map.groupBy(history, balanceGroupKey);
  const sourceDateMismatches = getSourceDateOrderMismatches(history);

  for (const [key, visibleRows] of pageGroups) {
    const group = historyGroups.get(key) || [];
    const openings = group.filter((row) => row.record_type === 'opening_balance');
    const opening = openings[0];
    if (openings.length > 1 || opening?.reported_balance == null) {
      const status = openings.length > 1 ? 'multiple_openings' : 'missing_opening';
      for (const row of visibleRows) balances.set(row.id, {
        running_balance: null, running_balance_status: status,
        source_date_order_mismatch: sourceDateMismatches.get(row.id) ?? null,
      });
      continue;
    }

    const visibleIds = new Set(visibleRows.map((row) => row.id));
    let cents = decimalToCents(opening.reported_balance);
    if (visibleIds.has(opening.id)) {
      balances.set(opening.id, { running_balance: centsToDecimal(cents), running_balance_status: 'calculated',
        source_date_order_mismatch: sourceDateMismatches.get(opening.id) ?? null });
    }
    for (const row of group.filter((row) => row.record_type === 'transaction').sort(compareTransactionOrder)) {
      cents += decimalToCents(row.debit) - decimalToCents(row.credit);
      if (visibleIds.has(row.id)) {
        balances.set(row.id, { running_balance: centsToDecimal(cents), running_balance_status: 'calculated',
          source_date_order_mismatch: sourceDateMismatches.get(row.id) ?? null });
      }
    }
  }
  return balances;
}

async function insertionGapsForPage(actor, filters, rows, transaction) {
  if (!actor.permissions.includes('transactions.create') || hasDetailFilters(viewFilters(actor) || {}) || filters.sort_by !== 'transaction_date' || filters.sort_order !== 'asc' || rows.length < 2) return [];
  const groups = [...Map.groupBy(rows.filter((row) => row.asal_kop?.trim()), balanceGroupKey).values()].map(([row]) => row);
  if (!groups.length) return [];
  const fixedFilters = viewFilters(actor);
  const fixedOrigin = fixedFilters?.asal_kop || (fixedFilters?.asal_kops?.length ? fixedFilters.asal_kops : null);
  const scopeGaps = fixedOrigin ? await explorerRepository.findRunningBalanceScopeGaps(groups, fixedOrigin, transaction) : [];
  const excluded = new Set(scopeGaps.map(balanceGroupKey));
  const completeGroups = groups.filter((group) => !excluded.has(balanceGroupKey(group)));
  if (!completeGroups.length) return [];
  const scopeWhere = await buildTransactionWhere(actor, {}, transaction);
  const history = await explorerRepository.findRunningBalanceRows(scopeWhere, completeGroups, transaction);
  return findInsertionGaps(rows, history);
}

export async function getInsertionPage(actor, filters, transaction) {
  const where = await buildTransactionWhere(actor, filters, transaction);
  const { count, rows } = await explorerRepository.findTransactions(
    where, filters.page, filters.limit, filters.sort_by, filters.sort_order, transaction
  );
  return { count, rows, insertGaps: await insertionGapsForPage(actor, filters, rows, transaction) };
}

export async function assertInsertionContext(actor, insertion, report, transaction) {
  const conflict = () => new AppError('Posisi sisipan berubah. Muat ulang tabel dan pilih posisi lagi.', 409, 'INSERTION_POSITION_CHANGED');
  if (!report || !actor.permissions.includes('transactions.create')) throw conflict();
  const { rows, insertGaps } = await getInsertionPage(actor, insertion.view, transaction);
  const gap = insertGaps.find((item) => item.above_id === insertion.above_id && item.below_id === insertion.below_id && item.above_version === insertion.above_version && item.below_version === insertion.below_version);
  const above = rows.find((row) => row.id === insertion.above_id);
  const below = rows.find((row) => row.id === insertion.below_id);
  if (!gap || above?.report_id !== report.id || below?.report_id !== report.id) throw conflict();
  return { gap, above, below };
}

export async function getTransactions(actor, filters) {
  const partialScope = hasDetailFilters(viewFilters(actor) || {});
  const { count, rows, balances, insertGaps } = await sequelize.transaction(
    { isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ, readOnly: true },
    async (transaction) => {
      const page = await getInsertionPage(actor, filters, transaction);
      return { ...page, balances: partialScope ? new Map() : await getRunningBalances(actor, page.rows, transaction) };
    }
  );
  return {
    data: rows.map((row) => ({
      ...serializeTransaction(row, actor),
      ...(balances.get(row.id) ?? {
        running_balance: null,
        running_balance_status: partialScope ? 'partial_scope' : 'unknown_origin',
        source_date_order_mismatch: null,
      }),
    })),
    insert_gaps: insertGaps,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total: count,
      total_pages: Math.ceil(count / filters.limit),
    },
  };
}

export async function getTransactionPosition(actor, id, filters) {
  return sequelize.transaction(
    { isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ, readOnly: true },
    async (transaction) => {
      const where = await buildTransactionWhere(actor, filters, transaction);
      const page = await explorerRepository.findTransactionPosition(
        where, id, filters.limit, filters.sort_by, filters.sort_order, transaction
      );
      return { page };
    }
  );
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
