import { col, fn, Op } from 'sequelize';

import { db } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import {
  pivotDrilldown,
  pivotExpression,
  pivotGroupWhere,
} from './explorer.pivotDimensions.js';
import { centsDecimal, decimalCents, sumPivotCells } from './explorer.pivotMath.js';
import * as explorerRepository from './explorer.repository.js';
import { buildTransactionWhere, serializeTransaction } from './explorer.service.js';

const MAX_CELLS = 500;
const MAX_ROWS = 100;
const MAX_COLUMNS = 30;

async function getLabels(dimension, ids) {
  if (!ids.length || !['department', 'account'].includes(dimension)) return new Map();
  if (dimension === 'department') {
    const rows = await db.departments.findAll({
      where: { id: { [Op.in]: ids } },
      attributes: ['id', 'name'],
      raw: true,
    });
    return new Map(rows.map((item) => [item.id, item.name]));
  }
  const rows = await db.accounts.findAll({
    where: { id: { [Op.in]: ids } },
    attributes: ['id', 'code', 'name'],
    raw: true,
  });
  return new Map(rows.map((item) => [item.id, `${item.code} — ${item.name}`]));
}

async function buildGroups(dimension, values) {
  const keys = [...new Set(values.map((value) => (value === null ? '' : String(value))))];
  const names = await getLabels(dimension, keys.filter(Boolean));
  const groups = keys.map((key) => ({
    key,
    label:
      dimension === 'date' && key
        ? new Intl.DateTimeFormat('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            timeZone: 'UTC',
          }).format(new Date(`${key}T00:00:00.000Z`))
        : dimension === 'month'
          ? key
          : dimension === 'period'
            ? `Periode ${key || '—'}`
            : names.get(key) || 'Belum diklasifikasikan',
    drilldown: pivotDrilldown(dimension, key),
  }));
  return groups.sort((a, b) => a.key.localeCompare(b.key, 'id-ID', { numeric: true }));
}

export async function getExplorerPivot(actor, input) {
  const { row_dimension, column_dimension, ...filters } = input;
  // Same fixed Saved View / report intersection as chart, summary and table;
  // grouping happens in SQL over the entire allowed result, NOT page 1.
  const where = {
    [Op.and]: [await buildTransactionWhere(actor, filters), { record_type: 'transaction' }],
  };
  const rowExpression = pivotExpression(row_dimension);
  const colExpression =
    column_dimension === 'none' ? null : pivotExpression(column_dimension);
  const groups = colExpression ? [rowExpression, colExpression] : [rowExpression];
  const data = await db.transactions.findAll({
    where,
    attributes: [
      [rowExpression, 'row_key'],
      ...(colExpression ? [[colExpression, 'column_key']] : []),
      [fn('COUNT', col('id')), 'transaction_count'],
      [fn('COALESCE', fn('SUM', col('debit')), '0.00'), 'total_debit'],
      [fn('COALESCE', fn('SUM', col('credit')), '0.00'), 'total_credit'],
    ],
    group: groups,
    order: groups.map((entry) => [entry, 'ASC']),
    limit: MAX_CELLS + 1,
    raw: true,
  });
  if (data.length > MAX_CELLS) {
    throw new AppError(
      'Terlalu banyak sel Pivot. Persempit filter dahulu.',
      422,
      'PIVOT_TOO_MANY_CELLS'
    );
  }
  const rows = await buildGroups(
    row_dimension,
    data.map((item) => item.row_key)
  );
  const columns =
    column_dimension === 'none'
      ? [{ key: '', label: 'Seluruh Data', drilldown: null }]
      : await buildGroups(
          column_dimension,
          data.map((item) => item.column_key)
        );
  if (rows.length > MAX_ROWS || columns.length > MAX_COLUMNS) {
    throw new AppError(
      'Terlalu banyak baris/kolom Pivot. Persempit filter atau ubah pengelompokan.',
      422,
      'PIVOT_TOO_WIDE'
    );
  }

  const cells = data.map((item) => ({
    row_key: item.row_key == null ? '' : String(item.row_key),
    column_key: colExpression && item.column_key != null ? String(item.column_key) : '',
    count: Number(item.transaction_count),
    total_debit: String(item.total_debit),
    total_credit: String(item.total_credit),
  }));
  const totals = sumPivotCells(cells);
  return {
    row_dimension,
    column_dimension,
    rows,
    columns,
    cells: cells.map((cell) => ({
      ...cell,
      net_movement: centsDecimal(
        decimalCents(cell.total_debit) - decimalCents(cell.total_credit)
      ),
    })),
    ...totals,
    excludes_opening_balance: true,
  };
}

// Detail endpoint is not a client-side filter of a paginated Explorer table.
// It reuses all server-side scope/Saved View constraints and adds the exact
// Pivot row/column intersection, including groups with NULL master IDs.
export async function getExplorerPivotDetails(actor, input) {
  const { row_dimension, row_key, column_dimension, column_key, page, ...filters } = input;
  const base = await buildTransactionWhere(actor, filters);
  const groups = [pivotGroupWhere(row_dimension, row_key)];
  if (column_dimension !== 'none')
    groups.push(pivotGroupWhere(column_dimension, column_key));
  const where = { [Op.and]: [base, { record_type: 'transaction' }, ...groups] };
  const limit = 20;
  const { count, rows } = await explorerRepository.findTransactions(
    where,
    page,
    limit,
    'transaction_date',
    'asc'
  );
  return {
    rows: rows.map((row) => serializeTransaction(row, actor)),
    pagination: { page, limit, total: count, total_pages: Math.ceil(count / limit) },
  };
}
