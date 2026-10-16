import { col, fn, Op } from 'sequelize';

import { db } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import { buildTransactionWhere } from './explorer.service.js';

const MAX_GROUPS = 200;

function toCents(value) {
  const text = String(value ?? '0');
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(text)) throw new Error('Nominal agregat tidak valid');
  const negative = text.startsWith('-');
  const [whole, fraction = ''] = (negative ? text.slice(1) : text).split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  return negative ? -cents : cents;
}

function toDecimal(cents) {
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;
  return `${negative ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`;
}

function monthEnd(value) {
  const [year, month] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

export async function getExplorerChart(actor, input) {
  const { dimension, ...filters } = input;
  const where = {
    [Op.and]: [await buildTransactionWhere(actor, filters), { record_type: 'transaction' }],
  };

  // Aggregate in MySQL rather than charting one paginated Explorer page.
  // Both user filters and the share-link fixed Saved View are enforced inside
  // buildTransactionWhere, exactly like /explorer/summary and /transactions.
  const groupColumn = {
    month: fn('DATE_FORMAT', col('transaction_date'), '%Y-%m'),
    period: col('period'),
    department: col('department_id'),
    account: col('account_id'),
  }[dimension];

  const result = await db.transactions.findAll({
    where,
    attributes: [
      [groupColumn, 'group_key'],
      [fn('COUNT', col('id')), 'transaction_count'],
      [fn('COALESCE', fn('SUM', col('debit')), '0.00'), 'total_debit'],
      [fn('COALESCE', fn('SUM', col('credit')), '0.00'), 'total_credit'],
    ],
    group: [groupColumn],
    order: [[groupColumn, 'ASC']],
    limit: MAX_GROUPS + 1,
    raw: true,
  });
  if (result.length > MAX_GROUPS) {
    throw new AppError(
      'Terlalu banyak kelompok untuk grafik. Persempit filter tahun/bulan atau departemen.',
      422,
      'CHART_TOO_MANY_GROUPS'
    );
  }

  const ids = result.map((row) => row.group_key).filter(Boolean);
  let names = new Map();
  if (dimension === 'department' && ids.length) {
    const departments = await db.departments.findAll({
      where: { id: { [Op.in]: ids } },
      attributes: ['id', 'name'],
      raw: true,
    });
    names = new Map(departments.map((item) => [item.id, item.name]));
  }
  if (dimension === 'account' && ids.length) {
    const accounts = await db.accounts.findAll({
      where: { id: { [Op.in]: ids } },
      attributes: ['id', 'code', 'name'],
      raw: true,
    });
    names = new Map(accounts.map((item) => [item.id, `${item.code} — ${item.name}`]));
  }

  const groups = result.map((record) => {
    const key = record.group_key === null ? '' : String(record.group_key);
    const debit = toCents(record.total_debit);
    const credit = toCents(record.total_credit);
    const label =
      dimension === 'month'
        ? key
        : dimension === 'period'
          ? `Periode ${key || '—'}`
          : names.get(key) || 'Belum diklasifikasikan';
    let drilldown = null;
    if (dimension === 'month' && /^\d{4}-(?:0[1-9]|1[0-2])$/.test(key)) {
      drilldown = { date_from: `${key}-01`, date_to: monthEnd(key) };
    }
    if (dimension === 'period' && key) drilldown = { period: key };
    if (dimension === 'department' && key) drilldown = { department_id: key };
    if (dimension === 'account' && key) drilldown = { account_id: key };
    return {
      key,
      label,
      count: Number(record.transaction_count),
      total_debit: toDecimal(debit),
      total_credit: toDecimal(credit),
      net_movement: toDecimal(debit - credit),
      drilldown,
    };
  });

  return { dimension, groups, excludes_opening_balance: true };
}
