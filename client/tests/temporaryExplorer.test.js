import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { getMapping, inspectRows } from "../src/features/imports/helper/excelInspector.js";
import {
  exploreTemporaryRows,
  formatTemporaryMoney,
  inferReportPeriod,
} from "../src/features/sandbox/helper/temporaryExplorer.js";

function worksheet(values) {
  const rows = values.map((items) => ({
    cellCount: items.length,
    getCell(index) {
      return { value: items[index - 1] ?? null };
    },
  }));
  return {
    rowCount: rows.length,
    getRow(index) {
      return (
        rows[index - 1] || {
          getCell() {
            return { value: null };
          },
        }
      );
    },
  };
}

const headers = [
  "Tanggal",
  "PIC",
  "Departement",
  "No Akun",
  "Nama Akun",
  "Keterangan",
  "Reference No.",
  "Debet",
  "Kredit",
  "Saldo",
  "Periode",
];
const data = worksheet([
  headers,
  ["31-Mar-26", "", "", "0", "Saldo Awal", "Saldo Awal", "", "100000", "", "100000", "I"],
  ["10-Apr-26", "Ririn", "Sales", "6100", "ATK", "Beli map", "R1", "", "20000", "80000", "I"],
  [
    "11-Apr-26",
    "Maya",
    "Marketing",
    "6200",
    "Jasa",
    "Pengembalian",
    "R2",
    "1000,75",
    "",
    "81000,75",
    "II",
  ],
  ["15-Apr-26", "Maya", "Sales", "6200", "Jasa", "Rusak", "R3", "0", "0", "0", "I"],
  ["", "", "", "", "", "", "", "101000,75", "20000", "81000,75", ""],
]);
const mapping = getMapping(data, 1);

const parsed = inspectRows(data, 1, mapping, 2026, 4);

test("infer report month from transaction, not previous-month opening balance", () => {
  assert.deepEqual(inferReportPeriod(data, 1, mapping), { year: 2026, month: 4 });
  assert.equal(parsed.rows.length, 4);
  assert.equal(parsed.counts.invalid, 1);
});

test("report period inference treats 29 December as January", () => {
  const sheet = { rowCount: 2, getRow(line) { const values = line === 1 ? ["Tanggal", "Keterangan", "Debet", "Kredit", "Periode"] : ["29-Dec-25", "Solar", 0, 100, "I"]; return { cellCount: values.length, getCell(index) { return { value: values[index - 1] ?? null }; } }; } };
  assert.deepEqual(inferReportPeriod(sheet, 1, { transaction_date: "A", description: "B", debit: "C", credit: "D", period: "E" }), { year: 2026, month: 1 });
});

test("filtered totals only include valid transactions and exclude opening balance", () => {
  const result = exploreTemporaryRows(parsed.rows);
  assert.equal(result.total, 4);
  assert.equal(result.summary.opening, 1);
  assert.equal(result.summary.invalid, 1);
  assert.equal(result.summary.transactions, 2);
  assert.equal(result.summary.debit, "1000.75");
  assert.equal(result.summary.credit, "20000.00");
  assert.equal(result.summary.net, "-18999.25");
  assert.equal(result.balanceSummary.opening_balance, "100000.00");
  assert.equal(result.balanceSummary.calculated_ending_balance, "81000.75");
  assert.equal(result.balanceSummary.ending_balance, null);
});

test("temporary report balances stay separate and do not change with transaction filters", () => {
  const rows = parsed.rows.slice(0, 3);
  const result = exploreTemporaryRows(rows, { account: "6200" });
  assert.equal(result.summary.transactions, 1);
  assert.equal(result.balanceSummary.opening_balance, "100000.00");
  assert.equal(result.balanceSummary.ending_balance, "81000.75");
  assert.equal(result.balanceSummary.ending_label, "Saldo akhir Excel");
});

test("temporary preview retains the Excel footer totals for direct comparison", () => {
  assert.deepEqual(parsed.footerSummary, {
    debit: "101000.75",
    credit: "20000.00",
    reported_balance: "81000.75",
  });
});

test("search, period, PIC, department, account, validity filters", () => {
  assert.equal(exploreTemporaryRows(parsed.rows, { q: "PENGEMBALIAN" }).total, 1);
  assert.equal(exploreTemporaryRows(parsed.rows, { period: "II" }).total, 1);
  assert.equal(exploreTemporaryRows(parsed.rows, { pic: "Ririn", department: "Sales" }).total, 1);
  assert.equal(exploreTemporaryRows(parsed.rows, { account: "6200" }).total, 2);
  assert.equal(exploreTemporaryRows(parsed.rows, { validity: "invalid" }).rows[0].row_number, 5);
  assert.equal(exploreTemporaryRows(parsed.rows, { validity: "valid" }).total, 3);
  assert.equal(exploreTemporaryRows(parsed.rows, { period: "III" }).summary.debit, "0.00");
});

test("sort and paginate without losing summary across pages", () => {
  const first = exploreTemporaryRows(parsed.rows, { sort: "date_desc" }, 1, 2);
  const second = exploreTemporaryRows(parsed.rows, { sort: "date_desc" }, 2, 2);
  assert.deepEqual(
    first.rows.map((row) => row.row_number),
    [5, 4],
  );
  assert.deepEqual(
    second.rows.map((row) => row.row_number),
    [3, 2],
  );
  assert.equal(first.summary.debit, second.summary.debit);
  assert.equal(exploreTemporaryRows(parsed.rows, {}, 999, 2).page, 2);
});

test("currency formatter does not lose precision on large values", () => {
  assert.equal(formatTemporaryMoney("9007199254740991.99"), "Rp9.007.199.254.740.991,99");
  assert.equal(formatTemporaryMoney("-18999.25"), "-Rp18.999,25");
});

test("temporary explorer has no persistence or network write dependency", async () => {
  const component = await readFile(
    new URL("../src/features/sandbox/components/TemporaryExplorerModal.jsx", import.meta.url),
    "utf8",
  );
  const commandBar = await readFile(
    new URL("../src/features/home/ExplorerCommandBar.jsx", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(
    component,
    // eslint-disable-next-line no-useless-escape
    /(?:localStorage\s*[.\[]|sessionStorage\s*[.\[]|indexedDB\s*[.\[]|fetch\(|axios\.|api\.post|api\.put|api\.patch)/i,
  );
  assert.match(commandBar, /permissions\.includes\("explorer\.sandbox"\)/);
  assert.match(component, /inspectRows\(/);
  assert.match(component, /Lihat Data/);
  const page = await readFile(
    new URL("../src/features/sandbox/components/TemporaryExplorerPage.jsx", import.meta.url),
    "utf8",
  );
  assert.match(page, /Buang Data/);
  assert.doesNotMatch(
    page,
    // eslint-disable-next-line no-useless-escape
    /(?:localStorage\s*[.\[]|sessionStorage\s*[.\[]|indexedDB\s*[.\[]|fetch\(|axios\.|api\.post|api\.put|api\.patch)/i,
  );
});

test("full-page year/month/type filters retain format validation and filter totals", () => {
  const april = exploreTemporaryRows(parsed.rows, {
    year: "2026",
    month: "04",
    record_type: "transaction",
  });
  assert.equal(april.total, 3);
  assert.equal(april.summary.opening, 0);
  assert.equal(april.summary.invalid, 1);
  assert.equal(april.summary.transactions, 2);
  assert.equal(exploreTemporaryRows(parsed.rows, { month: "03" }).summary.opening, 1);
  assert.equal(
    exploreTemporaryRows(parsed.rows, { record_type: "opening_balance" }).summary.debit,
    "0.00",
  );
});

test("temporary table offers pagination and keeps its header inside the scroll area", async () => {
  const page = await readFile(
    new URL("../src/features/sandbox/components/TemporaryExplorerPage.jsx", import.meta.url),
    "utf8",
  );
  const styles = await readFile(
    new URL("../src/features/sandbox/components/TemporaryExplorerPage.css", import.meta.url),
    "utf8",
  );
  const toolbarStyles = await readFile(
    new URL("../src/features/home/FloatingToolbar.css", import.meta.url),
    "utf8",
  );
  assert.match(page, /Math\.max\(data\.rows\.length, 1\)/);
  assert.match(page, /primaryLabel="Saldo akhir"/);
  assert.match(page, /calculated_ending_balance/);
  assert.match(page, /kop-temporary-pagination/);
  assert.match(page, /Baris per halaman/);
  assert.match(page, /<option value="all">Semua<\/option>/);
  assert.match(styles, /\.kop-temporary-table-scroll\s*\{[^}]*overflow:\s*auto/s);
  assert.match(styles, /\.kop-temporary-table-scroll th\s*\{[^}]*position:\s*sticky/s);
  assert.match(toolbarStyles, /\.floating-workspace-header\s*\{[^}]*position:\s*fixed/s);
});

test("sort by credit or debit keeps totals and row identities", () => {
  const credit = exploreTemporaryRows(parsed.rows, { sort: "credit_desc" });
  const debit = exploreTemporaryRows(parsed.rows, { sort: "debit_desc" });
  assert.equal(credit.rows[0].row_number, 3);
  assert.equal(debit.rows[0].row_number, 2);
  assert.equal(credit.summary.credit, debit.summary.credit);
});

test("standalone temporary page uses parsed rows and never sends Excel to backend", async () => {
  const page = await readFile(
    new URL("../src/features/sandbox/components/TemporaryExplorerPage.jsx", import.meta.url),
    "utf8",
  );
  const modal = await readFile(
    new URL("../src/features/sandbox/components/TemporaryExplorerModal.jsx", import.meta.url),
    "utf8",
  );
  const home = await readFile(
    new URL("../src/features/home/ExplorerHome.jsx", import.meta.url),
    "utf8",
  );
  assert.match(modal, /Lihat Data/);
  assert.match(modal, /onView\(\{[\s\S]*?rows: preview\.rows/);
  assert.match(home, /if \(temporaryData\)[\s\S]*?return \([\s\S]*?<TemporaryExplorerPage/);
  assert.match(page, /onBack/);
  assert.match(page, /onChangeFile/);
  assert.doesNotMatch(
    page + modal,
    /\b(?:api\.post|axios|fetch\(|localStorage|sessionStorage)\s*\(/,
  );
});
