import { col, fn, Op } from 'sequelize';

import { AppError } from '../../shared/AppError.js';

export const PIVOT_DIMENSIONS = ['date', 'month', 'period', 'department', 'account'];

export function pivotExpression(dimension) {
  const expressions = {
    date: () => fn('DATE_FORMAT', col('transaction_date'), '%Y-%m-%d'),
    month: () => fn('DATE_FORMAT', col('transaction_date'), '%Y-%m'),
    period: () => col('period'),
    department: () => col('department_id'),
    account: () => col('account_id'),
  };
  if (!expressions[dimension])
    throw new AppError('Kelompok Pivot tidak valid', 422, 'INVALID_PIVOT_DIMENSION');
  return expressions[dimension]();
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function pivotGroupWhere(dimension, key) {
  if (typeof key !== 'string')
    throw new AppError('Kunci kelompok Pivot tidak valid', 422, 'INVALID_PIVOT_GROUP');
  if (dimension === 'date') {
    if (!validDate(key))
      throw new AppError('Tanggal Pivot tidak valid', 422, 'INVALID_PIVOT_GROUP');
    return { transaction_date: key };
  }
  if (dimension === 'month') {
    if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(key))
      throw new AppError('Bulan Pivot tidak valid', 422, 'INVALID_PIVOT_GROUP');
    const [year, month] = key.split('-').map(Number);
    return {
      transaction_date: {
        [Op.between]: [
          `${key}-01`,
          new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10),
        ],
      },
    };
  }
  if (dimension === 'period') {
    if (key.length > 20)
      throw new AppError('Periode Pivot tidak valid', 422, 'INVALID_PIVOT_GROUP');
    return { period: key || null };
  }
  if (dimension === 'department' || dimension === 'account') {
    if (
      key &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)
    ) {
      throw new AppError('ID kelompok Pivot tidak valid', 422, 'INVALID_PIVOT_GROUP');
    }
    return { [dimension === 'department' ? 'department_id' : 'account_id']: key || null };
  }
  throw new AppError('Kelompok Pivot tidak valid', 422, 'INVALID_PIVOT_DIMENSION');
}

export function pivotDrilldown(dimension, key) {
  if (!key) return null;
  if (dimension === 'date' && validDate(key)) return { date_from: key, date_to: key };
  if (dimension === 'month' && /^\d{4}-(?:0[1-9]|1[0-2])$/.test(key)) {
    const [year, month] = key.split('-').map(Number);
    return {
      date_from: `${key}-01`,
      date_to: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10),
    };
  }
  if (dimension === 'period') return { period: key };
  if (dimension === 'department') return { department_id: key };
  if (dimension === 'account') return { account_id: key };
  return null;
}
