import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';

const fixtureDirectory = path.dirname(fileURLToPath(import.meta.url));
const headers = [
  'tanggal',
  'pic',
  'departement',
  'no_akun',
  'nama_akun',
  'keterangan',
  'reference_no',
  'debet',
  'kredit',
  'saldo',
  'periode',
];

const validRows = [
  [
    '2026-04-01',
    'Dewi',
    'Finance',
    '001001',
    'Kas Kecil',
    'Pengisian kas',
    'REF-NEW',
    300000,
    0,
    300000,
    'IV',
  ],
  [
    '2026-01-15',
    'Siti',
    'Finance',
    '110001',
    'Kas Operasional',
    'Pembelian ATK',
    'REF-001',
    500000,
    0,
    500000,
    'I',
  ],
  [
    '2026-02-05',
    'Budi',
    'Operasional',
    '210001',
    'Biaya Transport',
    'Biaya pengiriman',
    'REF-002',
    125000,
    0,
    425000,
    'II',
  ],
  [
    '2026-03-10',
    'Rina',
    'Marketing',
    '310001',
    'Biaya Promosi',
    'Kampanye Q1',
    'REF-003',
    275000,
    0,
    275000,
    'III',
  ],
];

const writeWorkbook = (filename, sheets) => {
  const workbook = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), name);
  }
  XLSX.writeFile(workbook, path.join(fixtureDirectory, filename));
};

fs.mkdirSync(fixtureDirectory, { recursive: true });
writeWorkbook('kop-valid.xlsx', { KOP: [headers, ...validRows] });
writeWorkbook('kop-invalid-header.xlsx', {
  KOP: [
    [...headers.slice(0, 6), ...headers.slice(7)],
    ...validRows.map((row) => [...row.slice(0, 6), ...row.slice(7)]),
  ],
});
writeWorkbook('kop-invalid-data.xlsx', {
  KOP: [headers, ['31/02/2026', '', 'Finance', '001001', 'Kas Kecil', '', null, 0, 0, 'abc', 'V']],
});
writeWorkbook('kop-multiple-sheets.xlsx', {
  Januari: [headers, validRows[0]],
  Februari: [headers, validRows[1]],
});
writeWorkbook('kop-header-not-first-row.xlsx', {
  KOP: [['Laporan KOP'], ['Dibuat untuk pengujian'], [], headers, validRows[0]],
});

console.log(`Fixture KOP berhasil dibuat di ${fixtureDirectory}`);
