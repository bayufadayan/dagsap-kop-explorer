// MySQL DECIMAL values remain strings throughout the API. Add integer cents,
// never JS Number money, even when amounts exceed Number.MAX_SAFE_INTEGER.
export function decimalCents(value) {
  const text = String(value ?? '0');
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(text))
    throw new Error('Nominal agregat Pivot tidak valid');
  const negative = text.startsWith('-');
  const [whole, fraction = ''] = (negative ? text.slice(1) : text).split('.');
  const result = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  return negative ? -result : result;
}

export function centsDecimal(value) {
  const negative = value < 0n;
  const positive = negative ? -value : value;
  return `${negative ? '-' : ''}${positive / 100n}.${String(positive % 100n).padStart(2, '0')}`;
}

export function sumPivotCells(cells) {
  const rowTotals = new Map();
  const columnTotals = new Map();
  const overall = { count: 0n, debit: 0n, credit: 0n };

  function add(target, cell) {
    target.count += BigInt(cell.count);
    target.debit += decimalCents(cell.total_debit);
    target.credit += decimalCents(cell.total_credit);
  }

  for (const cell of cells) {
    if (!rowTotals.has(cell.row_key))
      rowTotals.set(cell.row_key, { count: 0n, debit: 0n, credit: 0n });
    if (!columnTotals.has(cell.column_key))
      columnTotals.set(cell.column_key, { count: 0n, debit: 0n, credit: 0n });
    add(rowTotals.get(cell.row_key), cell);
    add(columnTotals.get(cell.column_key), cell);
    add(overall, cell);
  }

  function format(value) {
    return {
      count: Number(value.count),
      total_debit: centsDecimal(value.debit),
      total_credit: centsDecimal(value.credit),
      net_movement: centsDecimal(value.debit - value.credit),
    };
  }

  return {
    row_totals: Object.fromEntries(
      [...rowTotals].map(([key, value]) => [key, format(value)])
    ),
    column_totals: Object.fromEntries(
      [...columnTotals].map(([key, value]) => [key, format(value)])
    ),
    grand_total: format(overall),
  };
}
