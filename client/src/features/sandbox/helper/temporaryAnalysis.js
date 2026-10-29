import { centsToMoney, moneyToCents } from "./temporaryExplorer.js";

function groupValue(row, dimension) {
  if (dimension === "month") return String(row.transaction_date || "").slice(0, 7);
  const fields = {
    date: "transaction_date",
    period: "period",
    department: "department_name",
    account: "account_code",
  };
  return row[fields[dimension]] || "";
}

function group(row, dimension) {
  if (dimension === "none") return { key: "all", label: "Semua transaksi" };
  const key = groupValue(row, dimension);
  return {
    key,
    label:
      dimension === "account" && row.account_name
        ? `${key}: ${row.account_name}`
        : key || "Tanpa kelompok",
    drilldown: { [`local_${dimension}`]: key },
  };
}

function sum(rows) {
  const debit = rows.reduce((total, row) => total + moneyToCents(row.debit), 0n);
  const credit = rows.reduce((total, row) => total + moneyToCents(row.credit), 0n);
  return {
    count: rows.length,
    total_debit: centsToMoney(debit),
    total_credit: centsToMoney(credit),
    net_movement: centsToMoney(debit - credit),
  };
}

function validTransactions(rows) {
  return rows.filter((row) => row.record_type === "transaction" && !row.issues.length);
}

export function buildTemporaryChart(rows, dimension) {
  const groups = new Map();
  for (const row of validTransactions(rows)) {
    const item = group(row, dimension);
    if (!groups.has(item.key)) groups.set(item.key, { ...item, rows: [] });
    groups.get(item.key).rows.push(row);
  }
  return {
    groups: [...groups.values()].map(({ rows: items, ...item }) => ({ ...item, ...sum(items) })),
  };
}

export function buildTemporaryPivot(source, rowDimension, columnDimension) {
  const transactions = validTransactions(source);
  const rows = new Map();
  const columns = new Map();
  const cells = new Map();
  const rowItems = new Map();
  const columnItems = new Map();
  for (const item of transactions) {
    const row = group(item, rowDimension);
    const column = group(item, columnDimension);
    rows.set(row.key, row);
    columns.set(column.key, column);
    if (rows.size > 200 || columns.size > 40)
      return {
        error:
          "Kelompok terlalu banyak. Persempit filter atau pilih kelompok lain (maksimal 200 baris dan 40 kolom).",
      };
    const cellKey = JSON.stringify([row.key, column.key]);
    if (!cells.has(cellKey))
      cells.set(cellKey, { row_key: row.key, column_key: column.key, items: [] });
    cells.get(cellKey).items.push(item);
    if (!rowItems.has(row.key)) rowItems.set(row.key, []);
    rowItems.get(row.key).push(item);
    if (!columnItems.has(column.key)) columnItems.set(column.key, []);
    columnItems.get(column.key).push(item);
  }
  const sorted = (items) => [...items.values()].sort((a, b) => a.key.localeCompare(b.key, "id-ID"));
  return {
    rows: sorted(rows),
    columns: sorted(columns),
    cells: [...cells.values()].map(({ items, ...cell }) => ({ ...cell, ...sum(items) })),
    row_totals: Object.fromEntries([...rowItems].map(([key, items]) => [key, sum(items)])),
    column_totals: Object.fromEntries([...columnItems].map(([key, items]) => [key, sum(items)])),
    grand_total: sum(transactions),
  };
}

export function getTemporaryPivotDetails(rows, params) {
  const selected = validTransactions(rows).filter(
    (row) =>
      groupValue(row, params.row_dimension) === params.row_key &&
      (params.column_dimension === "none" ||
        groupValue(row, params.column_dimension) === params.column_key),
  );
  const totalPages = Math.max(1, Math.ceil(selected.length / 25));
  const page = Math.min(params.page || 1, totalPages);
  return {
    rows: selected.slice((page - 1) * 25, page * 25).map((row) => ({
      ...row,
      id: row.row_number,
      department: { name: row.department_name },
      account: { code: row.account_code, name: row.account_name },
    })),
    pagination: { total: selected.length, total_pages: totalPages },
  };
}
