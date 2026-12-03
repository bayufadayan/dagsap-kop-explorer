import assert from "node:assert/strict";
import test from "node:test";

import {
  formatMoneyFilterInput,
  formatMoneyInput,
  getMoneyInputCaretPosition,
  normalizeMoneyFilterInput,
  parseMoneyInput,
} from "../src/features/explorer/helper/explorerFormat.js";

test("filter nominal retains leading zeros and supports grouped decimals and negatives", () => {
  assert.equal(formatMoneyFilterInput("001"), "001");
  assert.equal(normalizeMoneyFilterInput("001"), "001");
  assert.equal(formatMoneyFilterInput("1000000,50"), "1.000.000,50");
  assert.equal(normalizeMoneyFilterInput("1.000.000,50"), "1000000.50");
  assert.equal(normalizeMoneyFilterInput("-10.000,25"), "-10000.25");
  assert.equal(normalizeMoneyFilterInput("10000.50"), "10000.50");
});

test("nominal manual dikelompokkan otomatis dengan format Indonesia", () => {
  assert.equal(formatMoneyInput("10000"), "10.000");
  assert.equal(formatMoneyInput("1000000"), "1.000.000");
  assert.equal(parseMoneyInput("1.000.000"), "1000000");
  assert.equal(formatMoneyInput(parseMoneyInput("1000000")), "1.000.000");
});

test("nominal desimal memakai koma dan nol berlebih di belakang tidak dianggap invalid", () => {
  assert.equal(formatMoneyInput("1000000.50"), "1.000.000,50");
  assert.equal(formatMoneyInput(parseMoneyInput("1.000.000,50")), "1.000.000,50");
  assert.equal(parseMoneyInput("1,0000"), "1.00");
  assert.equal(formatMoneyInput(parseMoneyInput("1,0000")), "1,00");
  assert.equal(formatMoneyInput(parseMoneyInput("1,234")), "1,2340");
});

test("nol nominal bulat tetap ada setelah pemisah ribuan disisipkan saat mengetik", () => {
  function typeSequentially(value) {
    let current = "";
    let display = formatMoneyInput(current);
    let caret = 0;
    for (const character of value) {
      const rawValue = display.slice(0, caret) + character + display.slice(caret);
      current = parseMoneyInput(rawValue);
      display = formatMoneyInput(current);
      caret = getMoneyInputCaretPosition(rawValue, caret + 1, display);
    }
    return display;
  }

  assert.equal(typeSequentially("60000"), "60.000");
  assert.equal(typeSequentially("600000"), "600.000");
  assert.equal(typeSequentially("1,0000"), "1,00");
});

test("hapus nol terakhir mengurangi nilai mentah dan memformat ulang", () => {
  const display = formatMoneyInput("48000");
  const editedDisplay = display.slice(0, -1);
  const value = parseMoneyInput(editedDisplay);
  assert.equal(display, "48.000");
  assert.equal(value, "4800");
  assert.equal(formatMoneyInput(value), "4.800");
});

test("posisi caret tetap mengikuti digit yang sedang diedit", () => {
  assert.equal(getMoneyInputCaretPosition("10000", 3, "10.000"), 4);
  assert.equal(getMoneyInputCaretPosition("1000,", 5, "1.000,"), 6);
});

test("saldo berjalan memakai nominal hasil hitung per baris, termasuk nol", async () => {
  const { formatRunningBalance } = await import("../src/features/explorer/helper/explorerFormat.js");
  assert.equal(typeof formatRunningBalance, "function");
  const row = { reported_balance: "14218469.00", running_balance_status: "calculated" };
  assert.deepEqual(formatRunningBalance({ ...row, running_balance: "24276500.00" }), {
    text: "Rp24.276.500", reason: null,
  });
  assert.deepEqual(formatRunningBalance({ ...row, running_balance: "24295000.00" }), {
    text: "Rp24.295.000", reason: null,
  });
  assert.deepEqual(formatRunningBalance({ ...row, running_balance: "0.00" }), {
    text: "Rp0", reason: null,
  });
});

test("saldo berjalan yang tidak tersedia menampilkan alasan tanpa memakai saldo Excel", async () => {
  const { formatRunningBalance } = await import("../src/features/explorer/helper/explorerFormat.js");
  assert.equal(typeof formatRunningBalance, "function");
  const cases = [
    ["missing_opening", /saldo awal.*belum/i],
    ["multiple_openings", /saldo awal.*lebih dari satu/i],
    ["partial_scope", /akses.*terbatas/i],
    ["unknown_origin", /asal kop.*belum/i],
    [undefined, /saldo.*belum/i],
  ];
  for (const [status, reason] of cases) {
    const display = formatRunningBalance({
      running_balance: null,
      running_balance_status: status,
      reported_balance: "14218469.00",
    });
    assert.equal(display.text, "—");
    assert.match(display.reason, reason);
  }
});
