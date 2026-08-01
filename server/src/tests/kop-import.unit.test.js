import { describe, expect, jest, test } from '@jest/globals';
import XLSX from 'xlsx';
import { MAX_FILE_SIZE } from '#constants/kop-import.constants';
import { validateExcelFile } from '../services/kop-import/kop-file-validation.service.js';
import {
  analyzeWorkbookStructure,
  normalizeHeader,
} from '../services/kop-import/kop-structure-validation.service.js';
import {
  normalizeDate,
  normalizeNominal,
  validateAndNormalizeRecord,
} from '../services/kop-import/kop-record-validation.service.js';
import { classifyNormalizedRecords } from '../services/kop-import/kop-classification.service.js';
import fingerprintModule from '../utils/kop-fingerprint.cjs';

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
const validRow = [
  '2026-04-01',
  'Dewi',
  'Finance',
  '001001',
  'Kas Kecil',
  'Pengisian kas',
  null,
  100,
  0,
  100,
  'iv',
];

const workbookFromSheets = (sheets) => {
  const workbook = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), name);
  }
  return workbook;
};

const uploadFile = (workbook, extension, mime, bookType) => {
  const buffer = XLSX.write(workbook, { type: 'buffer', bookType });
  return { originalname: `kop${extension}`, mimetype: mime, size: buffer.length, buffer };
};

describe('validasi file Excel', () => {
  test('menolak file lebih dari 5 MB', () => {
    expect(() =>
      validateExcelFile({
        originalname: 'kop.xlsx',
        mimetype: 'application/octet-stream',
        size: MAX_FILE_SIZE + 1,
        buffer: Buffer.alloc(1),
      })
    ).toThrow('File terlalu besar');
  });

  test('menolak ekstensi palsu melalui magic bytes', () => {
    expect(() =>
      validateExcelFile({
        originalname: 'palsu.xlsx',
        mimetype: 'application/octet-stream',
        size: 4,
        buffer: Buffer.from('teks'),
      })
    ).toThrow('tidak sesuai dengan format Excel');
  });

  test('menerima xlsx valid', () => {
    const file = uploadFile(
      workbookFromSheets({ KOP: [headers, validRow] }),
      '.xlsx',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'xlsx'
    );
    expect(validateExcelFile(file).workbook.SheetNames).toContain('KOP');
  });

  test('menerima xls valid', () => {
    const file = uploadFile(
      workbookFromSheets({ KOP: [headers, validRow] }),
      '.xls',
      'application/vnd.ms-excel',
      'biff8'
    );
    expect(validateExcelFile(file).workbook.SheetNames).toContain('KOP');
  });

  test('menolak workbook tanpa sheet', () => {
    const readSpy = jest.spyOn(XLSX, 'read').mockReturnValueOnce({ SheetNames: [], Sheets: {} });
    expect(() =>
      validateExcelFile({
        originalname: 'kosong.xlsx',
        mimetype: 'application/octet-stream',
        size: 4,
        buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      })
    ).toThrow('tidak memiliki sheet');
    readSpy.mockRestore();
  });
});

describe('validasi struktur workbook', () => {
  test('memilih sheet KOP secara case-insensitive', () => {
    const result = analyzeWorkbookStructure(
      workbookFromSheets({ Data: [['x']], ' kop ': [headers, validRow] })
    );
    expect(result.selectedSheet).toBe(' kop ');
    expect(result.status).toBe('structure_validated');
  });

  test('meminta pilihan untuk banyak sheet tanpa KOP', () => {
    const result = analyzeWorkbookStructure(
      workbookFromSheets({ Satu: [headers], Dua: [headers] })
    );
    expect(result.status).toBe('needs_sheet_selection');
    expect(result.analysis.sheets).toHaveLength(2);
  });

  test('menemukan header pada sepuluh baris pertama', () => {
    const result = analyzeWorkbookStructure(
      workbookFromSheets({ KOP: [['Judul'], [], [], headers, validRow] })
    );
    expect(result.headerRowNumber).toBe(4);
  });

  test('mendeteksi header wajib yang hilang', () => {
    const incomplete = headers.filter((header) => header !== 'reference_no');
    const result = analyzeWorkbookStructure(workbookFromSheets({ KOP: [incomplete, validRow] }));
    expect(result.status).toBe('needs_column_mapping');
    expect(result.analysis.missingHeaders).toContain('reference_no');
  });

  test('mendeteksi duplicate canonical header', () => {
    const duplicated = [...headers, 'debit'];
    const result = analyzeWorkbookStructure(
      workbookFromSheets({ KOP: [duplicated, [...validRow, 10]] })
    );
    expect(result.status).toBe('needs_column_mapping');
    expect(result.analysis.duplicateHeaders).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'debet' })])
    );
  });

  test('header tambahan hanya menghasilkan warning', () => {
    const result = analyzeWorkbookStructure(
      workbookFromSheets({
        KOP: [
          [...headers, 'catatan_tambahan'],
          [...validRow, 'ok'],
        ],
      })
    );
    expect(result.status).toBe('structure_validated');
    expect(result.warnings[0].code).toBe('ADDITIONAL_HEADERS');
  });

  test('normalisasi alias header konsisten', () => {
    expect(normalizeHeader(' Nomor Akun / ')).toBe('nomor_akun');
  });
});

describe('normalisasi dan validasi record', () => {
  test('menormalisasi tanggal, nominal, teks, dan periode', () => {
    const raw = Object.fromEntries(headers.map((header, index) => [header, validRow[index]]));
    raw.tanggal = 46023;
    raw.debet = '1.250.000';
    raw.pic = '  Dewi   Lestari ';
    const { normalizedData, errors } = validateAndNormalizeRecord(raw);
    expect(normalizedData.tanggal).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(normalizedData.debet).toBe(1250000);
    expect(normalizedData.pic).toBe('Dewi Lestari');
    expect(normalizedData.periode).toBe('IV');
    expect(errors).toEqual([]);
  });

  test('tanggal dan nominal ambigu tidak diterima diam-diam', () => {
    expect(normalizeDate('01/02/03')).toBeNull();
    expect(normalizeNominal('bukan angka')).toBeNull();
  });

  test('mengumpulkan seluruh error per field', () => {
    const { errors } = validateAndNormalizeRecord({
      tanggal: '31/02/2026',
      periode: 'V',
      debet: 0,
      kredit: 0,
      saldo: 'x',
    });
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'tanggal', code: 'INVALID_DATE' }),
        expect.objectContaining({ field: 'periode', code: 'INVALID_PERIOD' }),
        expect.objectContaining({ field: 'saldo', code: 'INVALID_NUMBER' }),
        expect.objectContaining({ field: 'debet', code: 'DEBET_OR_KREDIT_REQUIRED' }),
      ])
    );
  });
});

describe('fingerprint dan klasifikasi', () => {
  const normalized = {
    tanggal: '2026-01-15',
    pic: 'Siti',
    departement: 'Finance',
    no_akun: '110001',
    nama_akun: 'Kas Operasional',
    keterangan: 'Pembelian ATK',
    reference_no: 'REF-001',
    debet: 500000,
    kredit: 0,
    saldo: 500000,
    periode: 'I',
  };

  test('exact duplicate terklasifikasi benar', () => {
    const keys = fingerprintModule.createKopFingerprints(normalized);
    const result = classifyNormalizedRecords(
      [normalized],
      [{ id: 'a', exactKey: keys.exactKey, revisionKey: keys.revisionKey }]
    );
    expect(result[0]).toMatchObject({ classification: 'duplicate', matchedRecordIds: ['a'] });
  });

  test('revision candidate terklasifikasi benar', () => {
    const old = { ...normalized, debet: 1, saldo: 1 };
    const keys = fingerprintModule.createKopFingerprints(old);
    const result = classifyNormalizedRecords(
      [normalized],
      [{ id: 'a', exactKey: keys.exactKey, revisionKey: keys.revisionKey }]
    );
    expect(result[0].classification).toBe('revision_candidate');
  });

  test('ambiguous candidate menyimpan seluruh ID', () => {
    const keys = fingerprintModule.createKopFingerprints({ ...normalized, debet: 1, saldo: 1 });
    const result = classifyNormalizedRecords(
      [normalized],
      [
        { id: 'a', exactKey: 'x', revisionKey: keys.revisionKey },
        { id: 'b', exactKey: 'y', revisionKey: keys.revisionKey },
      ]
    );
    expect(result[0]).toMatchObject({
      classification: 'ambiguous_candidate',
      matchedRecordIds: ['a', 'b'],
    });
  });
});
