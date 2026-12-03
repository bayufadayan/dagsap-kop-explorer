import assert from 'node:assert/strict';
import test from 'node:test';

import * as XLSX from 'xlsx';

import { parseCoaWorkbook } from '../src/features/masters/helper/coaImport.js';

test('reads Excel headers and preserves formatted account numbers and zero', () => {
  const book = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([['account_number', 'account_name', 'type', 'dr_cr', 'notes'], [7, 'Kas', 'Kas/Bank', 'Dr', ''], [0, 'Saldo Awal']]);
  sheet.A2.z = '0000';
  XLSX.utils.book_append_sheet(book, sheet, 'COA');
  const rows = parseCoaWorkbook(book, XLSX);
  assert.equal(rows[0].code, '0007');
  assert.equal(rows[1].code, '0');
  assert.equal(rows[0].row_number, 2);
});

test('rejects missing headers, oversized ranges, and formulas', () => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['wrong']]), 'COA');
  assert.throws(() => parseCoaWorkbook(book, XLSX), /header/i);
  book.Sheets.COA = XLSX.utils.aoa_to_sheet([['account_number', 'account_name'], ['100', 'Kas']]);
  book.Sheets.COA.A2.f = '1+99';
  assert.throws(() => parseCoaWorkbook(book, XLSX), /rumus/i);
  delete book.Sheets.COA.A2.f;
  book.Sheets.COA['!ref'] = 'A1:B1002';
  assert.throws(() => parseCoaWorkbook(book, XLSX), /1000/);
});
