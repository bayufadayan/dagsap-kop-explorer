import { Op, col, fn } from "sequelize";
import { db } from "../../config/database.js";
import { AppError } from "../../shared/AppError.js";
import { buildTransactionWhere } from "./explorer.service.js";
import { centsDecimal, decimalCents, sumPivotCells } from "./explorer.pivotMath.js";

const MAX_CELLS = 500;
const MAX_ROWS = 100;
const MAX_COLUMNS = 30;

function groupExpression(dimension) {
  const columns = {
    month: () => fn("DATE_FORMAT", col("transaction_date"), "%Y-%m"),
    period: () => col("period"),
    department: () => col("department_id"),
    account: () => col("account_id")
  };
  return columns[dimension]();
}

async function getLabels(dimension, ids) {
  if (!ids.length || !["department", "account"].includes(dimension)) return new Map();
  if (dimension === "department") {
    const rows = await db.departments.findAll({ where: { id: { [Op.in]: ids } }, attributes: ["id", "name"], raw: true });
    return new Map(rows.map((item) => [item.id, item.name]));
  }
  const rows = await db.accounts.findAll({ where: { id: { [Op.in]: ids } }, attributes: ["id", "code", "name"], raw: true });
  return new Map(rows.map((item) => [item.id, `${item.code} — ${item.name}`]));
}

function drilldown(dimension, key) {
  if (!key) return null;
  if (dimension === "month" && /^\d{4}-(?:0[1-9]|1[0-2])$/.test(key)) {
    const [year, month] = key.split("-").map(Number);
    return { date_from: `${key}-01`, date_to: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) };
  }
  if (dimension === "period") return { period: key };
  if (dimension === "department") return { department_id: key };
  if (dimension === "account") return { account_id: key };
  return null;
}

async function buildGroups(dimension, values) {
  const keys = [...new Set(values.map((value) => value === null ? "" : String(value)))];
  const names = await getLabels(dimension, keys.filter(Boolean));
  const groups = keys.map((key) => ({
    key,
    label: dimension === "month" ? key : dimension === "period" ? `Periode ${key || "—"}` : names.get(key) || "Belum diklasifikasikan",
    drilldown: drilldown(dimension, key)
  }));
  return groups.sort((a, b) => a.key.localeCompare(b.key, "id-ID", { numeric: true }));
}

export async function getExplorerPivot(actor, input) {
  const { row_dimension, column_dimension, ...filters } = input;
  // Same fixed Saved View / report intersection as chart, summary and table;
  // grouping happens in SQL over the entire allowed result, NOT page 1.
  const where = { [Op.and]: [await buildTransactionWhere(actor, filters), { record_type: "transaction" }] };
  const rowExpression = groupExpression(row_dimension);
  const colExpression = column_dimension === "none" ? null : groupExpression(column_dimension);
  const groups = colExpression ? [rowExpression, colExpression] : [rowExpression];
  const data = await db.transactions.findAll({
    where,
    attributes: [
      [rowExpression, "row_key"],
      ...(colExpression ? [[colExpression, "column_key"]] : []),
      [fn("COUNT", col("id")), "transaction_count"],
      [fn("COALESCE", fn("SUM", col("debit")), "0.00"), "total_debit"],
      [fn("COALESCE", fn("SUM", col("credit")), "0.00"), "total_credit"]
    ],
    group: groups,
    order: groups.map((entry) => [entry, "ASC"]),
    limit: MAX_CELLS + 1,
    raw: true
  });
  if (data.length > MAX_CELLS) {
    throw new AppError("Terlalu banyak sel Pivot. Persempit filter dahulu.", 422, "PIVOT_TOO_MANY_CELLS");
  }
  const rows = await buildGroups(row_dimension, data.map((item) => item.row_key));
  const columns = column_dimension === "none"
    ? [{ key: "", label: "Seluruh Data", drilldown: null }]
    : await buildGroups(column_dimension, data.map((item) => item.column_key));
  if (rows.length > MAX_ROWS || columns.length > MAX_COLUMNS) {
    throw new AppError("Terlalu banyak baris/kolom Pivot. Persempit filter atau ubah pengelompokan.", 422, "PIVOT_TOO_WIDE");
  }

  const cells = data.map((item) => ({
    row_key: item.row_key == null ? "" : String(item.row_key),
    column_key: colExpression && item.column_key != null ? String(item.column_key) : "",
    count: Number(item.transaction_count),
    total_debit: String(item.total_debit),
    total_credit: String(item.total_credit)
  }));
  const totals = sumPivotCells(cells);
  return {
    row_dimension, column_dimension, rows, columns,
    cells: cells.map((cell) => ({ ...cell, net_movement: centsDecimal(decimalCents(cell.total_debit) - decimalCents(cell.total_credit)) })),
    ...totals, excludes_opening_balance: true
  };
}
