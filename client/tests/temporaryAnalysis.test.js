import assert from "node:assert/strict";
import test from "node:test";

import { parseAmount } from "../src/features/imports/helper/excelInspector.js";
import {
  buildTemporaryChart,
  buildTemporaryPivot,
  getTemporaryPivotDetails,
} from "../src/features/sandbox/helper/temporaryAnalysis.js";
import { exploreTemporaryRows } from "../src/features/sandbox/helper/temporaryExplorer.js";
import { createTemporaryWorkbook } from "../src/features/sandbox/helper/temporaryExport.js";

const row = (number, values = {}) => ({
  row_number: number,
  transaction_date: "2026-10-28",
  description: "Transaksi uji",
  department_name: "Operasional",
  account_code: "6100",
  account_name: "ATK",
  period: "I",
  record_type: "transaction",
  issues: [],
  debit: "0.00",
  credit: "100.25",
  ...values,
});

test("local chart and pivot use all filtered valid transactions with exact decimal totals", () => {
  const rows = Array.from({ length: 30 }, (_, index) => row(index + 1));
  rows.push(
    row(31, { record_type: "opening_balance", credit: "9999.00" }),
    row(32, { issues: ["Invalid"], credit: "9999.00" }),
  );
  const filtered = exploreTemporaryRows(rows, {}, 1, 25);
  const chart = buildTemporaryChart(filtered.filteredRows, "department");
  const pivot = buildTemporaryPivot(filtered.filteredRows, "date", "account");
  assert.equal(filtered.rows.length, 25);
  assert.equal(chart.groups[0].count, 30);
  assert.equal(chart.groups[0].total_credit, "3007.50");
  assert.equal(pivot.grand_total.total_credit, filtered.summary.credit);
  assert.equal(pivot.cells[0].net_movement, "-3007.50");
});

test("cross-group details and drilldown include the same rows, including empty group names", () => {
  const rows = [row(1), row(2, { account_code: "6200" }), row(3, { department_name: "" })];
  const pivot = buildTemporaryPivot(rows, "department", "account");
  const selected = exploreTemporaryRows(rows, {
    ...pivot.rows[0].drilldown,
    ...pivot.columns[0].drilldown,
  });
  const details = getTemporaryPivotDetails(rows, {
    row_dimension: "department",
    row_key: pivot.rows[0].key,
    column_dimension: "account",
    column_key: "6100",
    page: 1,
  });
  assert.deepEqual(
    selected.rows.map((item) => item.row_number),
    details.rows.map((item) => item.id),
  );
  assert.equal(details.rows[0].department.name, "");
  assert.equal(
    exploreTemporaryRows(rows, { local_department: "Operasional", local_account: "6200" }).total,
    1,
  );
});

test("large values remain exact and local pivot detail pagination covers every row", () => {
  const rows = Array.from({ length: 26 }, (_, index) =>
    row(index + 1, { debit: "9007199254740993.01", credit: "0.00" }),
  );
  assert.equal(buildTemporaryChart(rows, "month").groups[0].total_debit, "234187180623265818.26");
  const details = getTemporaryPivotDetails(rows, {
    row_dimension: "month",
    row_key: "2026-10",
    column_dimension: "none",
    page: 2,
  });
  assert.equal(details.rows.length, 1);
  assert.equal(details.rows[0].id, 26);
  assert.equal(details.pagination.total_pages, 2);
});

test("local pivot limits ask for narrower grouping instead of silently truncating totals", () => {
  const rows = Array.from({ length: 41 }, (_, index) =>
    row(index + 1, { account_code: String(index) }),
  );
  assert.match(buildTemporaryPivot(rows, "date", "account").error, /Persempit filter/);
  assert.equal(buildTemporaryPivot(rows, "date", "none").grand_total.count, 41);
});

test("temporary date range is inclusive and excludes unparseable dates", () => {
  const rows = [
    row(1, { transaction_date: "2026-10-27" }),
    row(2),
    row(3, { transaction_date: "invalid", issues: ["Tanggal tidak valid"] }),
  ];
  const filtered = exploreTemporaryRows(rows, { date_from: "2026-10-28", date_to: "2026-10-28" });
  assert.deepEqual(
    filtered.rows.map((item) => item.row_number),
    [2],
  );
  assert.equal(filtered.summary.credit, "100.25");
  assert.equal(exploreTemporaryRows(rows, { date_to: "2026-10-27" }).total, 1);
});

test("Excel export keeps all filtered rows, selected columns, literal text and exact large amounts", async () => {
  const imported = await import("exceljs");
  const ExcelJS = imported.default || imported;
  const buffer = await createTemporaryWorkbook(
    [row(1, { description: "=1+1", debit: "9007199254740993.01" })],
    [
      { key: "description", label: "Keterangan" },
      { key: "debit", label: "Debet" },
    ],
  );
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  assert.equal(sheet.columnCount, 2);
  assert.equal(sheet.getCell("A2").value, "=1+1");
  assert.equal(sheet.getCell("B2").value, "9.007.199.254.740.993,01");
  assert.equal(parseAmount(sheet.getCell("B2").value), "9007199254740993.01");
});
