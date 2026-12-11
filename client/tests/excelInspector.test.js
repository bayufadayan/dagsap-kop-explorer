import assert from "node:assert/strict";
import test from "node:test";

import {
  chooseSheet,
  // eslint-disable-next-line no-unused-vars
  detectHeader,
  getMapping,
  inspectRows,
  parseAmount,
  parseDate,
  textValue,
} from "../src/features/imports/helper/excelInspector.js";

function worksheet(name, values) {
  const rows = values.map((items) => ({
    cellCount: items.length,
    getCell(index) {
      return { value: items[index - 1] ?? null };
    },
  }));
  return {
    name,
    rowCount: rows.length,
    getRow(line) {
      return (
        rows[line - 1] || {
          cellCount: 0,
          getCell() {
            return { value: null };
          },
        }
      );
    },
  };
}

const headings = [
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

test("rentang inspector Oktober adalah 29 September sampai 28 Oktober", () => {
  const dates = ["28-Sep-26", "29-Sep-26", "28-Oct-26", "29-Oct-26"];
  const ws = worksheet("KOP", [headings, ...dates.map((date) => [date, "Wahyu", "Driver", "6100", "BBM", "Solar", "", 0, 100, "", "I"])]);
  const result = inspectRows(ws, 1, getMapping(ws, 1), 2026, 10);
  assert.deepEqual(result.rows.map((row) => row.issues.includes("Tanggal di luar rentang laporan yang dipilih")), [true, false, false, true]);
});

test("saldo awal pada 28 September dapat masuk laporan Oktober", () => {
  const ws = worksheet("KOP", [headings, ["28-Sep-26", "", "", "0", "Saldo Awal", "Saldo Awal", "", 0, 0, 1000, ""]]);
  const result = inspectRows(ws, 1, getMapping(ws, 1), 2026, 10);
  assert.equal(result.rows[0].record_type, "opening_balance");
  assert.equal(result.rows[0].issues.includes("Tanggal di luar rentang laporan yang dipilih"), false);
});

test("kolom Divisi dan Departemen dipetakan terpisah, termasuk header lama", () => {
  assert.deepEqual(getMapping(worksheet("KOP", [["Divisi", "Departemen"]]), 1), {
    department_name: "A",
    depo_cabang: "B",
  });
  assert.deepEqual(getMapping(worksheet("KOP", [["Departement", "Depo/Cabang"]]), 1), {
    department_name: "A",
    depo_cabang: "B",
  });
});
const sheet = worksheet("KOP", [
  ["KOP PERIODE APRIL 2026"],
  [],
  [],
  headings,
  ["31-Mar-26", "", "", "0", "Saldo Awal", "Saldo Awal", "", 24335000, 0, 24335000, "I"],
  [
    "10-Apr-26",
    "Ririn",
    "Sales",
    "6100-5001",
    "ATK",
    "Beli amplop",
    "GW-01",
    0,
    46000,
    24289000,
    "I",
  ],
  [
    "22-Apr-26",
    "Ririn",
    "Marketing",
    "6100-5001",
    "ATK",
    "Beli map",
    "GW-02",
    "",
    "33.000",
    "24.256.000",
    "II",
  ],
  ["", "", "", "", "", "TOTAL", "", "0", "79.000", "24.256.000", ""],
]);

test("tanggal Excel dan Indonesia dibaca tanpa menebak periode", () => {
  assert.equal(parseDate("31-Mar-26"), "2026-03-31");
  assert.equal(parseDate("22-Apr-26"), "2026-04-22");
  assert.equal(parseDate("10-04-2026"), "2026-04-10");
  assert.equal(parseDate("31-02-2026"), null);
  assert.equal(parseDate(46122), "2026-04-10");
});

test("format rupiah, tanpa floating point, maksimal dua desimal", () => {
  assert.equal(parseAmount("Rp 24.335.000"), "24335000.00");
  assert.equal(parseAmount("24.335.000,25"), "24335000.25");
  assert.equal(parseAmount("24,335,000.25"), "24335000.25");
  assert.equal(parseAmount("100.001"), "100001.00");
  assert.equal(parseAmount("123,456"), "123456.00");
  assert.equal(parseAmount("9007199254740991.99"), "9007199254740991.99");
  assert.equal(parseAmount("1.234,567"), null);
  assert.equal(parseAmount("ABC"), null);
  assert.equal(parseAmount({ formula: "SUM(A1:A2)" }), null);
});

test("formula cached result dan formula kosong tidak disulap jadi 0", () => {
  assert.equal(textValue({ formula: "A1+A2", result: 1100 }), "1100");
  assert.equal(textValue({ formula: "A1+A2" }), "");
});

test("mendeteksi sheet/header/mapping otomatis, tidak menyimpan footer sebagai transaksi", () => {
  const workbook = { worksheets: [worksheet("Catatan", [["lain"]]), sheet] };
  const detected = chooseSheet(workbook);
  assert.equal(detected.sheetName, "KOP");
  assert.equal(detected.headerRow, 4);
  assert.equal(detected.mapping.reported_balance, "J");
  assert.equal(detected.mapping.credit, "I");
  const preview = inspectRows(sheet, 4, detected.mapping, 2026, 4);
  assert.equal(preview.rows.length, 3);
  assert.equal(preview.counts.opening, 1);
  assert.equal(preview.counts.transactions, 2);
  assert.equal(preview.counts.invalid, 0);
  assert.equal(preview.rows[2].credit, "33000.00");
  assert.equal(preview.rows[2].period, "II");
  assert.equal(preview.ready, true);
});

test("baris tidak valid dan mapping ganda ditolak", () => {
  const broken = worksheet("KOP", [
    headings,
    ["31-Feb-26", "A", "Sales", "111", "Akun", "Beli", "R", 0, 123, 0, "I"],
  ]);
  const mapping = getMapping(broken, 1);
  const result = inspectRows(broken, 1, mapping, 2026, 4);
  assert.equal(result.counts.invalid, 1);
  assert.equal(result.ready, false);
  const copied = inspectRows(broken, 1, { ...mapping, credit: "H" }, 2026, 4);
  assert.equal(copied.ready, false);
  assert.match(copied.warnings[0], /dua field/i);
});

test("footer angka saja tidak dimasukkan sebagai transaksi di inspector", () => {
  const ws = worksheet("KOP", [
    headings,
    [
      "31-Mar-26",
      "Nadia",
      "Finance",
      "1101-1003",
      "Kas",
      "Saldo Awal",
      "",
      100000,
      "",
      100000,
      "I",
    ],
    ["10-Apr-26", "Eva", "Legal", "6200-2009", "Benda Pos", "Kirim", "", "", 25000, 75000, "I"],
    ["", "", "", "", "", "", "", 100000, 25000, 75000, ""],
  ]);
  const result = inspectRows(ws, 1, getMapping(ws, 1), 2026, 4);
  assert.equal(result.rows.length, 2);
  assert.equal(result.counts.invalid, 0);
  assert(!result.warnings.some((message) => message.includes("rekap bawah belum dikenali")));
});
