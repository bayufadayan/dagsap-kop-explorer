import assert from 'node:assert/strict';
import test from 'node:test';

import * as XLSX from 'xlsx';

import { parseOriginWorkbook } from '../src/features/masters/helper/originImport.js';

function createWorkbook(rows) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), 'Asal KOP');
  return book;
}

test('origin workbook reads one source column and preserves source row numbers', () => {
  const book = createWorkbook([
    ['origin_location_name'],
    ['GRAND WIJAYA'],
    [''],
    ['OFFICE BANDUNG'],
  ]);

  assert.deepEqual(parseOriginWorkbook(book, XLSX), [
    { row_number: 2, name: 'GRAND WIJAYA' },
    { row_number: 4, name: 'OFFICE BANDUNG' },
  ]);
});

test('origin workbook rejects missing or additional non-empty columns', () => {
  assert.throws(() => parseOriginWorkbook(createWorkbook([['wrong'], ['KOP A']]), XLSX), /header/i);
  assert.throws(
    () => parseOriginWorkbook(createWorkbook([['origin_location_name', 'catatan'], ['KOP A', 'legacy']] ), XLSX),
    /satu kolom/i
  );
});

test('origin workbook rejects formulas and Excel error values', () => {
  const formulaHeaderBook = createWorkbook([['origin_location_name'], ['KOP A']]);
  formulaHeaderBook.Sheets['Asal KOP'].A1 = { t: 's', v: 'origin_location_name', f: '"origin_location_name"' };
  assert.throws(() => parseOriginWorkbook(formulaHeaderBook, XLSX), /Header.*rumus/i);

  const formulaBook = createWorkbook([['origin_location_name'], ['KOP A']]);
  formulaBook.Sheets['Asal KOP'].A2 = { t: 's', v: 'KOP A', f: '"KOP A"' };
  assert.throws(() => parseOriginWorkbook(formulaBook, XLSX), /rumus/i);

  const errorBook = createWorkbook([['origin_location_name'], ['KOP A']]);
  errorBook.Sheets['Asal KOP'].A2 = { t: 'e', v: '#VALUE!' };
  assert.throws(() => parseOriginWorkbook(errorBook, XLSX), /bermasalah/i);
});

test('origin workbook ignores distant formatting and caps populated data rows at 1000', () => {
  const sparseBook = createWorkbook([['origin_location_name'], ['KOP A']]);
  sparseBook.Sheets['Asal KOP']['!ref'] = 'A1:A1048576';
  sparseBook.Sheets['Asal KOP'].A1048576 = { t: 'z', s: { numFmt: 'General' } };
  assert.deepEqual(parseOriginWorkbook(sparseBook, XLSX), [{ row_number: 2, name: 'KOP A' }]);

  const oversizedBook = createWorkbook([
    ['origin_location_name'],
    ...Array.from({ length: 1001 }, (_, index) => [`KOP ${index + 1}`]),
  ]);
  assert.throws(() => parseOriginWorkbook(oversizedBook, XLSX), /1000/);
});
