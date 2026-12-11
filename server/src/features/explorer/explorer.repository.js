import { col, fn, literal, Op, QueryTypes } from 'sequelize';

import { db, sequelize } from '../../config/database.js';
import { originScopeWhere } from '../../shared/originScope.js';
import { transactionOrder, transactionOrderAttributes } from './transactionOrder.js';

const detailIncludes = [
  { model: db.kasbons, as: 'kasbon', required: false, where: { deleted_at: null } },
  { model: db.reports, as: 'report', attributes: ['id', 'year', 'month'], required: false },
  {
    model: db.accounts,
    as: 'account',
    attributes: ['id', 'code', 'name'],
    required: false,
  },
  { model: db.departments, as: 'department', attributes: ['id', 'name'], required: false },
  {
    model: db.import_batches,
    as: 'origin_import_batch',
    attributes: ['id', 'color', 'filename', 'committed_at', 'asal_kop'],
    required: false,
  },
];

export function findReports(where = {}, transaction) {
  return db.reports.findAll({
    where,
    transaction,
    attributes: ['id', 'year', 'month'],
    order: [
      ['year', 'DESC'],
      ['month', 'DESC'],
    ],
  });
}

export function findReport(where) {
  return db.reports.findOne({
    where,
    attributes: ['id', 'year', 'month', 'created_at', 'updated_at'],
  });
}

export function findTransactions(where, page, limit, sortBy, sortOrder, transaction) {
  return db.transactions.findAndCountAll({
    where,
    transaction,
    include: detailIncludes,
    attributes: {
      include: transactionOrderAttributes(),
      exclude: [
        'initial_fingerprint',
        'current_fingerprint',
        'revision_fingerprint',
        'fingerprint_scheme',
      ],
    },
    order: transactionOrder(sortBy, sortOrder),
    offset: (page - 1) * limit,
    limit,
    distinct: true,
  });
}

export async function findTransactionPosition(where, id, limit, sortBy, sortOrder, transaction) {
  const fields = ['transaction_date', 'period', 'pic_name', 'description', 'reference_no', 'debit', 'credit', 'created_at'];
  if (!fields.includes(sortBy) || !['asc', 'desc'].includes(sortOrder)) throw new Error('Invalid sort');
  const direction = sortOrder.toUpperCase();
  const dateDirection = sortBy === 'transaction_date' ? direction : 'ASC';
  const order = sortBy === 'transaction_date' ? '' : `transactions.\`${sortBy}\` ${direction}, `;
  const rank = literal(`ROW_NUMBER() OVER (ORDER BY ${order}transactions.transaction_date ${dateDirection}, transactions.ledger_position ${dateDirection}, transactions.ledger_sequence ${dateDirection})`);
  const inner = sequelize.dialect.queryGenerator.selectQuery('transactions', {
    attributes: ['id', [rank, 'position']], where,
  }, db.transactions).replace(/;$/, '');
  const rows = await sequelize.query(`SELECT position FROM (${inner}) AS ranked WHERE id = :id`, {
    replacements: { id }, type: QueryTypes.SELECT, transaction,
  });
  return rows.length ? Math.floor((Number(rows[0].position) - 1) / limit) + 1 : null;
}

function runningBalanceGroupConditions(groups) {
  return {
    [Op.or]: groups.map(({ report_id, asal_kop }) => ({
      report_id,
      ...originScopeWhere({ originScope: [asal_kop] }),
    })),
  };
}

export function findRunningBalanceScopeGaps(groups, fixedOrigin, transaction) {
  return db.transactions.findAll({
    where: {
      ...runningBalanceGroupConditions(groups),
      deleted_at: null,
      asal_kop: Array.isArray(fixedOrigin) ? { [Op.notIn]: fixedOrigin } : { [Op.ne]: fixedOrigin },
    },
    attributes: ['report_id', 'asal_kop'],
    raw: true,
    transaction,
  });
}

export function findRunningBalanceRows(scopeWhere, groups, transaction) {
  return db.transactions.findAll({
    where: {
      [Op.and]: [scopeWhere, runningBalanceGroupConditions(groups)],
    },
    attributes: [
      'id', 'report_id', 'asal_kop', 'transaction_date', 'record_type', 'debit', 'credit',
      'reported_balance', 'origin_import_batch_id', 'created_at',
      'ledger_position', 'ledger_sequence',
      ...transactionOrderAttributes(),
    ],
    include: [{
      model: db.import_batches,
      as: 'origin_import_batch',
      attributes: ['committed_at'],
      required: false,
    }],
    raw: true,
    nest: true,
    transaction,
  });
}

export function findTransaction(where) {
  return db.transactions.findOne({
    where,
    include: detailIncludes,
    attributes: {
      exclude: [
        'initial_fingerprint',
        'current_fingerprint',
        'revision_fingerprint',
        'fingerprint_scheme',
      ],
    },
  });
}

export function summarize(where) {
  return db.transactions.findOne({
    where: { ...where, record_type: 'transaction' },
    attributes: [
      [fn('COUNT', col('id')), 'transaction_count'],
      [fn('COALESCE', fn('SUM', col('debit')), '0.00'), 'total_debit'],
      [fn('COALESCE', fn('SUM', col('credit')), '0.00'), 'total_credit'],
    ],
    raw: true,
  });
}

export function findOpeningBalance(where) {
  return db.transactions.findAll({
    where: { ...where, record_type: 'opening_balance' },
    attributes: ['reported_balance'],
    raw: true,
  });
}

export function findBalanceSources(where) {
  return db.transactions.findAll({
    where,
    attributes: ['origin_import_batch_id'],
    group: ['origin_import_batch_id'],
    raw: true,
  });
}

export async function findFilterOptions(where) {
  const [periodRows, departmentRows, accountRows, originRows, branchRows] =
    await Promise.all([
      db.transactions.findAll({
        where: { ...where, record_type: 'transaction' },
        attributes: ['period'],
        group: ['period'],
        order: [['period', 'ASC']],
        raw: true,
      }),
      db.transactions.findAll({
        where: { ...where, department_id: { [Op.ne]: null } },
        attributes: ['department_id'],
        group: ['department_id'],
        raw: true,
      }),
      db.transactions.findAll({
        where: { ...where, account_id: { [Op.ne]: null } },
        attributes: ['account_id'],
        group: ['account_id'],
        raw: true,
      }),
      db.transactions.findAll({
        where,
        attributes: ['asal_kop'],
        group: ['asal_kop'],
        raw: true,
      }),
      db.transactions.findAll({
        where,
        attributes: ['depo_cabang'],
        group: ['depo_cabang'],
        raw: true,
      }),
    ]);
  const departments = departmentRows.length
    ? await db.departments.findAll({
        where: { id: { [Op.in]: departmentRows.map((row) => row.department_id) } },
        attributes: ['id', 'name'],
        order: [['name', 'ASC']],
        raw: true,
      })
    : [];
  const accounts = accountRows.length
    ? await db.accounts.findAll({
        where: { id: { [Op.in]: accountRows.map((row) => row.account_id) } },
        attributes: ['id', 'code', 'name'],
        order: [['code', 'ASC']],
        raw: true,
      })
    : [];
  return {
    periods: periodRows.map((row) => row.period),
    departments,
    accounts,
    asal_kop: originRows
      .map((row) => row.asal_kop)
      .filter(Boolean)
      .sort(),
    depo_cabang: branchRows
      .map((row) => row.depo_cabang)
      .filter(Boolean)
      .sort(),
    has_unknown_asal_kop: originRows.some((row) => !row.asal_kop),
    has_unknown_depo_cabang: branchRows.some((row) => !row.depo_cabang),
  };
}
