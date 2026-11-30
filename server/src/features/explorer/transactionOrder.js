import { cast, col, fn, literal } from 'sequelize';

const sourceRowNumber = literal(`(
  SELECT MIN(original_row.row_number)
  FROM import_rows AS original_row
  WHERE original_row.transaction_id = transactions.id
    AND original_row.import_batch_id = transactions.origin_import_batch_id
    AND original_row.decision IN ('insert', 'insert_as_new')
)`);
const sourceOrderTime = fn(
  'COALESCE',
  col('origin_import_batch.committed_at'),
  col('transactions.created_at')
);

export function transactionOrderAttributes() {
  return [
    [sourceRowNumber, 'source_row_number'],
    [sourceOrderTime, 'source_order_time'],
  ];
}

export function transactionOrder(sortBy, sortOrder) {
  const direction = sortBy === 'transaction_date' ? sortOrder.toUpperCase() : 'ASC';
  const chronological = [
    [col('transactions.transaction_date'), direction],
    [sourceOrderTime, direction],
    [
      cast(fn('COALESCE', col('transactions.origin_import_batch_id'), ''), 'BINARY'),
      direction,
    ],
    [fn('COALESCE', sourceRowNumber, 4294967296), direction],
    [col('transactions.created_at'), direction],
    [cast(col('transactions.id'), 'BINARY'), direction],
  ];
  return sortBy === 'transaction_date'
    ? chronological
    : [[col(`transactions.${sortBy}`), sortOrder.toUpperCase()], ...chronological];
}

export function compareTransactionOrder(left, right) {
  const keys = (row) => [
    row.transaction_date,
    new Date(
      row.source_order_time ?? row.origin_import_batch?.committed_at ?? row.created_at
    ).getTime(),
    row.origin_import_batch_id ?? '',
    Number(row.source_row_number ?? Infinity),
    new Date(row.created_at).getTime(),
    row.id,
  ];
  const leftKeys = keys(left);
  const rightKeys = keys(right);
  for (let index = 0; index < leftKeys.length; index += 1) {
    if (leftKeys[index] < rightKeys[index]) return -1;
    if (leftKeys[index] > rightKeys[index]) return 1;
  }
  return 0;
}

export function getSourceDateOrderMismatches(rows) {
  const result = new Map(rows.map((row) => [row.id, null]));
  const batches = Map.groupBy(
    rows.filter((row) => row.origin_import_batch_id),
    (row) => row.origin_import_batch_id
  );
  for (const batch of batches.values()) {
    const known = batch
      .filter((row) => row.source_row_number != null)
      .sort(
        (left, right) => Number(left.source_row_number) - Number(right.source_row_number)
      );
    const mismatch = known.some(
      (row, index) => index > 0 && row.transaction_date < known[index - 1].transaction_date
    );
    const state = mismatch ? true : known.length === batch.length ? false : null;
    for (const row of known) result.set(row.id, state);
  }
  return result;
}
