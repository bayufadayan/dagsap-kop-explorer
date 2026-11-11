import assert from "node:assert/strict";
import test from "node:test";

import {
  formatMoneyInput,
  getMoneyInputCaretPosition,
  parseMoneyInput,
} from "../src/features/explorer/helper/explorerFormat.js";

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
