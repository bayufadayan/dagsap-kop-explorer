import assert from 'node:assert/strict';
import test from 'node:test';

import ExcelJS from 'exceljs';

import {
  decimalCents,
  inspectPreviousPeriodBalance,
  inspectReconciliation,
  parseAmount,
  parseDate,
  parseOfficialWorkbook,
} from '../src/features/imports/imports.parser.js';

const mapping = {
  transaction_date: 'A',
  pic_name: 'B',
  department_name: 'C',
  account_code: 'D',
  account_name: 'E',
  description: 'F',
  reference_no: 'G',
  debit: 'H',
  credit: 'I',
  reported_balance: 'J',
  period: 'K',
};

test('server parser validates money and dates conservatively', () => {
  assert.equal(parseDate('31-Mar-26'), '2026-03-31');
  assert.equal(parseAmount('Rp 24.335.000,25'), '24335000.25');
  assert.equal(parseAmount('1.000.000,50'), '1000000.50');
  assert.equal(parseAmount(1234.567), null);
  assert.equal(parseAmount({ formula: '1+2' }), null);
  assert.equal(decimalCents('-0.50'), -50n);
});

test('saldo awal dibandingkan dengan saldo akhir hitung bulan sebelumnya', () => {
  const previousReport = { year: 2026, month: 3 };
  const previousRows = [
    { record_type: 'opening_balance', reported_balance: '100.00' },
    { record_type: 'transaction', debit: '25.00', credit: '5.00' },
  ];
  const matched = inspectPreviousPeriodBalance('120.00', previousRows, previousReport);
  assert.equal(matched.status, 'matched');
  assert.equal(matched.previous_ending_balance, '120.00');
  assert.equal(matched.difference, '0.00');

  const mismatch = inspectPreviousPeriodBalance('121.50', previousRows, previousReport);
  assert.equal(mismatch.status, 'mismatch');
  assert.equal(mismatch.difference, '1.50');
  assert.equal(inspectPreviousPeriodBalance('120.00', [], null).status, 'not_available');
});

test('official parse ignores notes after the footer and uses footer for reconciliation', async () => {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('KOP');
  worksheet.addRow(['Laporan KOP April 2026']);
  worksheet.addRow([]);
  worksheet.addRow([]);
  worksheet.addRow([
    'Tanggal',
    'PIC',
    'Departement',
    'No Akun',
    'Nama Akun',
    'Keterangan',
    'Reference No.',
    'Debet',
    'Kredit',
    'Saldo',
    'Periode',
  ]);
  worksheet.addRow([
    '31-Mar-26',
    '',
    '',
    '0',
    'Saldo Awal',
    'Saldo Awal',
    '',
    24335000,
    0,
    24335000,
    'I',
  ]);
  worksheet.addRow([
    '10-Apr-26',
    'Ririn',
    'Sales',
    '6100-5001',
    'ATK',
    'Beli amplop',
    'GW-01',
    0,
    46000,
    24289000,
    'I',
  ]);
  worksheet.addRow([
    '22-Apr-26',
    'Ririn',
    'Sales',
    '6100-5001',
    'ATK',
    'Beli map',
    'GW-02',
    0,
    33000,
    24256000,
    'II',
  ]);
  worksheet.addRow(['', '', '', '', '', 'TOTAL', '', 0, 79000, 24256000, '']);
  worksheet.addRow([
    'CATATAN:',
    '',
    '',
    '',
    '',
    'Catatan di bawah rekap',
    '',
    '',
    '',
    '',
    '',
  ]);
  const file = Buffer.from(await workbook.xlsx.writeBuffer());
  const parsed = await parseOfficialWorkbook(file, {
    sheet_name: 'KOP',
    header_row: 4,
    column_mapping: mapping,
    report_year: 2026,
    report_month: 4,
  });
  assert.equal(parsed.rows.length, 3);
  assert.equal(parsed.rows[0].record_type, 'opening_balance');
  assert.equal(parsed.rows[2].period, 'II');
  assert.equal(parsed.footer.row_number, 8);
  assert.equal(inspectReconciliation(parsed.rows, parsed.footer).status, 'matched');
});

test('official parser still rejects a transaction after the footer', async () => {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('KOP');
  worksheet.addRow([
    'Tanggal',
    'PIC',
    'Departement',
    'No Akun',
    'Nama Akun',
    'Keterangan',
    'Reference No.',
    'Debet',
    'Kredit',
    'Saldo',
    'Periode',
  ]);
  worksheet.addRow([
    '30-Apr-26',
    'Eva',
    'Legal',
    '6200-2009',
    'Benda Pos',
    'Kirim dokumen',
    'GW-01',
    0,
    46000,
    24289000,
    'II',
  ]);
  worksheet.addRow(['', '', '', '', '', 'TOTAL', '', 0, 46000, 24289000, '']);
  worksheet.addRow([
    '30-Apr-26',
    'Eva',
    'Legal',
    '6200-2009',
    'Benda Pos',
    'Kirim lainnya',
    'GW-02',
    0,
    1000,
    24288000,
    'II',
  ]);

  await assert.rejects(
    parseOfficialWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()), {
      sheet_name: 'KOP',
      header_row: 1,
      column_mapping: mapping,
      report_year: 2026,
      report_month: 4,
    }),
    /Baris transaksi ditemukan setelah rekap pada baris 4/
  );
});

test('angka-only footer termasuk saldo awal; selisih saldo berjalan tetap ditandai', async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('KOP');
  sheet.addRow([
    'Tanggal',
    'PIC',
    'Departement',
    'No Akun',
    'Nama Akun',
    'Keterangan',
    'Reference No.',
    'Debet',
    'Kredit',
    'Saldo',
    'Periode',
  ]);
  sheet.addRow([
    '31-Mar-26',
    'Nadia',
    'Accounting/ Finance',
    '1101-1003',
    'Kas Operasional - Jakarta',
    'Saldo Awal April 2026',
    '',
    24335000,
    '',
    24335000,
    'I',
  ]);
  sheet.addRow([
    '10-Apr-26',
    'Eva',
    'Legal',
    '6200-2009',
    'Benda Pos',
    'Kirim dokumen',
    'ABC',
    '',
    46000,
    24289000,
    'I',
  ]);
  sheet.addRow([
    '10-Apr-26',
    'Yudi',
    'Sales',
    '6100-5001',
    'Contoh Produk',
    'Pembelian produk',
    'ABC',
    '',
    33000,
    24256000,
    'I',
  ]);
  sheet.addRow([
    '10-Apr-26',
    'Sudaryono',
    'Sales',
    '6100-5008',
    'ATK',
    'Print dokumen',
    'ABC',
    '',
    25000,
    24231000,
    'I',
  ]);
  sheet.addRow([
    '10-Apr-26',
    'Suaslam',
    'AR',
    '6200-2009',
    'Benda Pos',
    'Kirim dokumen',
    'ABC',
    '',
    18000,
    24213000,
    'I',
  ]);
  sheet.addRow([
    '30-Apr-26',
    'Nadia',
    'Accounting/ Finance',
    '8100-9000',
    'Pendapatan Lain-Lain',
    'Pembulatan',
    '',
    86,
    '',
    12430500,
    'II',
  ]);
  sheet.addRow(['', '', '', '', '', '', '', 24335086, 122000, 24213086, '']);
  sheet.addRow(['CATATAN BEBAS']);
  const parsed = await parseOfficialWorkbook(
    Buffer.from(await workbook.xlsx.writeBuffer()),
    {
      sheet_name: 'KOP',
      header_row: 1,
      column_mapping: mapping,
      report_year: 2026,
      report_month: 4,
    }
  );
  assert.equal(parsed.rows.length, 6);
  assert.equal(parsed.footer.row_number, 8);
  assert.equal(parsed.rows[0].transaction_date, '2026-03-31');
  assert.equal(parsed.rows.at(-1).period, 'II');
  const result = inspectReconciliation(parsed.rows, parsed.footer);
  assert.equal(result.status, 'mismatch');
  assert.equal(result.totals_match, true);
  assert.equal(result.footer_balance_match, true);
  assert.equal(result.totals.matched_scope, 'including_opening');
  assert.equal(result.balance_checks.mismatches.length, 1);
  assert.deepEqual(result.balance_checks.mismatches[0], {
    row_number: 7,
    expected: '24213086.00',
    reported: '12430500.00',
    difference: '-11782586.00',
  });
});

test('angka-only footer dan saldo berjalan cocok bila Excel benar', async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('KOP');
  sheet.addRow([
    'Tanggal',
    'PIC',
    'Departement',
    'No Akun',
    'Nama Akun',
    'Keterangan',
    'Ref',
    'Debet',
    'Kredit',
    'Saldo',
    'Periode',
  ]);
  sheet.addRow([
    '31-Mar-26',
    '',
    '',
    '0',
    'Saldo Awal',
    'Saldo Awal',
    '',
    100000,
    '',
    100000,
    'I',
  ]);
  sheet.addRow([
    '10-Apr-26',
    'Eva',
    'Legal',
    '6200-2009',
    'Benda Pos',
    'Kirim',
    '',
    '',
    25000,
    75000,
    'I',
  ]);
  sheet.addRow(['', '', '', '', '', '', '', 100000, 25000, 75000, '']);
  const parsed = await parseOfficialWorkbook(
    Buffer.from(await workbook.xlsx.writeBuffer()),
    {
      sheet_name: 'KOP',
      header_row: 1,
      column_mapping: mapping,
      report_year: 2026,
      report_month: 4,
    }
  );
  const result = inspectReconciliation(parsed.rows, parsed.footer);
  assert.equal(result.status, 'matched');
  assert.equal(result.totals.matched_scope, 'including_opening');
  assert.equal(result.balance_checks.status, 'verified');
  assert.equal(result.footer_balance_match, true);
});

test('jumlah rekap berbeda perlu tinjauan cakupan, bukan dianggap cocok', async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('KOP');
  sheet.addRow([
    'Tanggal',
    'PIC',
    'Departement',
    'No Akun',
    'Nama Akun',
    'Keterangan',
    'Ref',
    'Debet',
    'Kredit',
    'Saldo',
    'Periode',
  ]);
  sheet.addRow([
    '31-Mar-26',
    '',
    '',
    '0',
    'Saldo Awal',
    'Saldo Awal',
    '',
    100000,
    '',
    100000,
    'I',
  ]);
  sheet.addRow([
    '10-Apr-26',
    'Eva',
    'Legal',
    '6200-2009',
    'Benda Pos',
    'Kirim',
    '',
    '',
    25000,
    75000,
    'I',
  ]);
  sheet.addRow(['', '', '', '', '', '', '', 150000, 25000, 75000, '']);
  const parsed = await parseOfficialWorkbook(
    Buffer.from(await workbook.xlsx.writeBuffer()),
    {
      sheet_name: 'KOP',
      header_row: 1,
      column_mapping: mapping,
      report_year: 2026,
      report_month: 4,
    }
  );
  const result = inspectReconciliation(parsed.rows, parsed.footer);
  assert.equal(result.status, 'unverifiable');
  assert.equal(result.totals_match, false);
  assert.equal(result.totals.matched_scope, null);
});

test('saldo berjalan tidak ditebak tanpa opening atau bila tanggal tidak terurut', () => {
  const standard = {
    record_type: 'transaction',
    debit: '0.00',
    credit: '5.00',
    reported_balance: '95.00',
    transaction_date: '2026-04-09',
    row_number: 3,
  };
  assert.equal(
    inspectReconciliation([standard], null).balance_checks.status,
    'unverifiable'
  );
  const opening = {
    ...standard,
    record_type: 'opening_balance',
    debit: '100.00',
    credit: '0.00',
    reported_balance: '100.00',
    transaction_date: '2026-03-31',
    row_number: 2,
  };
  const backwards = { ...standard, transaction_date: '2026-03-30' };
  assert.equal(
    inspectReconciliation([opening, backwards], null).balance_checks.status,
    'unverifiable'
  );
});
