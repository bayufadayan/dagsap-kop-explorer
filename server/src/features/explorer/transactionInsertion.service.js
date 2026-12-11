import { AppError } from '../../shared/AppError.js';
import { normalizeOrigin } from '../../shared/originScope.js';
import { compareTransactionOrder } from './transactionOrder.js';

export function findInsertionGaps(pageRows, history) {
  const groups = Map.groupBy(history, (row) => JSON.stringify([row.report_id, normalizeOrigin(row.asal_kop)]));
  const successors = new Map();
  const ambiguousGroups = new Set();
  for (const [key, group] of groups) {
    if (group.filter((row) => row.record_type === 'opening_balance').length > 1) {
      ambiguousGroups.add(key);
      continue;
    }
    const ordered = [...group].sort(compareTransactionOrder);
    ordered.forEach((row, index) => successors.set(row.id, ordered[index + 1]?.id));
  }
  const gaps = [];
  for (let index = 0; index < pageRows.length - 1; index += 1) {
    const above = pageRows[index];
    const below = pageRows[index + 1];
    const origin = normalizeOrigin(above.asal_kop);
    if (!origin || above.report_id !== below.report_id || origin !== normalizeOrigin(below.asal_kop)) continue;
    if (ambiguousGroups.has(JSON.stringify([above.report_id, origin])) || successors.get(above.id) !== below.id || below.record_type === 'opening_balance') continue;
    const year = Number(above.report?.year);
    const month = Number(above.report?.month);
    if (!year || !month) continue;
    const first = new Date(Date.UTC(year, month - 2, 29)).toISOString().slice(0, 10);
    const last = new Date(Date.UTC(year, month - 1, 28)).toISOString().slice(0, 10);
    const min = above.record_type === 'opening_balance' && above.transaction_date < first
      ? first
      : above.transaction_date;
    if (min < first || min > last) continue;
    const max = below.transaction_date < last ? below.transaction_date : last;
    if (max < min) continue;
    gaps.push({ above_id: above.id, below_id: below.id, above_version: above.version,
      below_version: below.version, default_date: min,
      min_date: min, max_date: max });
  }
  return gaps;
}

export function assertInsertionRows(rows, gap, origin) {
  let previous = gap.min_date;
  for (const row of rows) {
    if (!row.transaction_date || row.transaction_date < previous || row.transaction_date > gap.max_date || normalizeOrigin(row.asal_kop) !== normalizeOrigin(origin)) {
      throw new AppError('Tanggal atau Asal KOP tidak sesuai posisi sisipan.', 422, 'INVALID_INSERTION_ROWS');
    }
    previous = row.transaction_date;
  }
}
