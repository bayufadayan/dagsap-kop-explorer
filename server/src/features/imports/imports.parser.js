import * as XLSX from 'xlsx';

import {
  cleanMasterName,
  normalizeAccountCode,
  normalizeMasterName,
} from '../masters/masters.helper.js';

export const FIELD_NAMES = [
  'transaction_date',
  'pic_name',
  'department_name',
  'account_code',
  'account_name',
  'description',
  'reference_no',
  'debit',
  'credit',
  'reported_balance',
  'period',
  'depo_cabang',
];

function columnIndex(label) {
  return [...label].reduce((n, char) => n * 26 + char.charCodeAt(0) - 64, 0);
}

export function valueText(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date)
    return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`;
  if (typeof value === 'object') {
    if (value.result !== undefined && value.result !== null) return valueText(value.result);
    if (Array.isArray(value.richText))
      return value.richText.map((part) => part.text || '').join('');
    if (value.text !== undefined) return String(value.text);
    return '';
  }
  return String(value).trim();
}

export function parseDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return valueText(value);
  if (typeof value === 'number' && value > 1 && value < 100000)
    return valueText(new Date(Math.round((value - 25569) * 86400000)));
  const str = valueText(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const date = new Date(`${str}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && valueText(date) === str ? str : null;
  }
  const match = str.match(/^(\d{1,2})[\s\-/]([\p{L}]{3,9}|\d{1,2})[\s\-/](\d{2}|\d{4})$/u);
  if (!match) return null;
  const map = {
    jan: 1,
    feb: 2,
    mar: 3,
    apr: 4,
    mei: 5,
    may: 5,
    jun: 6,
    jul: 7,
    agt: 8,
    agu: 8,
    aug: 8,
    sep: 9,
    okt: 10,
    oct: 10,
    nov: 11,
    des: 12,
    dec: 12,
  };
  const token = match[2].toLowerCase();
  const month = /^\d+$/.test(token) ? Number(token) : map[token];
  const year = match[3].length === 2 ? 2000 + Number(match[3]) : Number(match[3]);
  const day = Number(match[1]);
  if (!month || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? valueText(date)
    : null;
}

export function parseAmount(value) {
  if (value === null || value === undefined || (typeof value === 'string' && !value.trim()))
    return '0.00';
  if (typeof value === 'object') {
    if (value.result === undefined || value.result === null) return null;
    value = value.result;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || Math.abs(value) >= Number.MAX_SAFE_INTEGER) return null;
    const rounded = Number(value.toFixed(2));
    const tolerance = Math.min(Number.EPSILON * Math.max(1, Math.abs(value)) * 2, 0.000001);
    if (Math.abs(value - rounded) > tolerance) return null;
    return rounded.toFixed(2);
  }
  let text = String(value)
    .trim()
    .replace(/^Rp\.?\s*/i, '')
    .replace(/\s/g, '');
  if (/^\(.*\)$/.test(text)) text = `-${text.slice(1, -1)}`;
  if (!/^-?[\d.,]+$/.test(text)) return null;
  const negative = text.startsWith('-');
  text = text.replace('-', '');
  const dot = text.lastIndexOf('.');
  const comma = text.lastIndexOf(',');
  let decimal = '';
  let whole = text;
  if (dot >= 0 && comma >= 0) {
    const split = Math.max(dot, comma);
    decimal = text.slice(split + 1);
    whole = text.slice(0, split).replace(/[.,]/g, '');
  } else if (comma >= 0 || dot >= 0) {
    const split = Math.max(dot, comma);
    const suffix = text.slice(split + 1);
    if (suffix.length <= 2 && suffix.length >= 1) {
      decimal = suffix;
      whole = text.slice(0, split).replace(/[.,]/g, '');
    } else if (suffix.length === 3) whole = text.replace(/[.,]/g, '');
    else return null;
  }
  if (!/^\d+$/.test(whole) || (decimal && !/^\d{1,2}$/.test(decimal))) return null;
  whole = whole.replace(/^0+(?=\d)/, '');
  if (whole.length > 16) return null;
  return `${negative ? '-' : ''}${whole}.${decimal.padEnd(2, '0')}`;
}

export function decimalCents(value) {
  const [whole, cents] = value.split('.');
  return BigInt(whole) * 100n + BigInt(cents) * (whole.startsWith('-') ? -1n : 1n);
}

function normalizeRowData(
  rawData,
  values,
  line,
  year,
  month,
  importRange = false,
  isFirst = false,
  openingOverride = null
) {
  const opening =
    openingOverride ??
    (/saldo awal/i.test(`${rawData.description} ${rawData.account_name}`) ||
      (rawData.account_code === '0' && !rawData.pic_name && !!rawData.reported_balance) ||
      (isFirst && !rawData.pic_name && !rawData.description && !!rawData.reported_balance));
  const debit = parseAmount(values.debit);
  const credit = parseAmount(values.credit);
  const balance = rawData.reported_balance ? parseAmount(values.reported_balance) : null;
  const date = parseDate(values.transaction_date);
  const issues = [];
  if (cleanMasterName(rawData.pic_name).length > 150 || normalizeMasterName(rawData.pic_name).length > 150)
    issues.push('Nama PIC maksimal 150 karakter');
  if (!date) issues.push('Tanggal tidak valid');
  if (!opening && !rawData.description) issues.push('Keterangan wajib diisi');
  if (!opening && !rawData.period) issues.push('Periode wajib diisi');
  if (debit === null || credit === null || (rawData.reported_balance && balance === null))
    issues.push('Nominal tidak valid');
  if (debit?.startsWith('-') || credit?.startsWith('-'))
    issues.push('Debet atau kredit negatif');
  if (!opening && debit === '0.00' && credit === '0.00')
    issues.push('Debet dan kredit sama-sama nol');
  if (!opening && debit !== '0.00' && credit !== '0.00')
    issues.push('Debet dan kredit sama-sama terisi');
  if (
    date &&
    (importRange
      ? date < new Date(Date.UTC(year, month - 2, 28)).toISOString().slice(0, 10) ||
        date > new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
      : !opening &&
        (Number(date.slice(0, 4)) !== year || Number(date.slice(5, 7)) !== month))
  )
    issues.push('Tanggal di luar rentang laporan');
  return {
    row_number: line,
    raw_data: rawData,
    issues,
    record_type: opening ? 'opening_balance' : 'transaction',
    transaction_date: date,
    pic_name: cleanMasterName(rawData.pic_name),
    department_name: cleanMasterName(rawData.department_name),
    account_code: normalizeAccountCode(rawData.account_code),
    account_name: cleanMasterName(rawData.account_name),
    description: cleanMasterName(rawData.description || (opening ? 'Saldo Awal' : '')),
    reference_no: cleanMasterName(rawData.reference_no),
    debit,
    credit,
    reported_balance: balance,
    period: cleanMasterName(rawData.period),
    depo_cabang: cleanMasterName(rawData.depo_cabang),
  };
}

function makeRow(
  worksheetRow,
  mapping,
  line,
  year,
  month,
  isFirst,
  edits,
  openingOverride
) {
  const rawData = Object.fromEntries(
    FIELD_NAMES.map((field) => [
      field,
      mapping[field]
        ? valueText(worksheetRow.getCell(columnIndex(mapping[field])).value)
        : '',
    ])
  );
  const values = Object.fromEntries(
    FIELD_NAMES.map((field) => [
      field,
      mapping[field] ? worksheetRow.getCell(columnIndex(mapping[field])).value : '',
    ])
  );
  const effective = { ...rawData, ...edits };
  const normalized = normalizeRowData(
    effective,
    { ...values, ...edits },
    line,
    year,
    month,
    true,
    isFirst,
    openingOverride
  );
  normalized.raw_data = rawData;
  return normalized;
}

export function parseManualImportRows(
  rows,
  year,
  month,
  firstRowNumber,
  importRange = false
) {
  return rows.map((entry, index) => {
    const rawData = Object.fromEntries(
      FIELD_NAMES.map((field) => [field, entry[field] || ''])
    );
    return {
      ...normalizeRowData(
        rawData,
        rawData,
        firstRowNumber + index,
        year,
        month,
        importRange
      ),
      asal_kop: cleanMasterName(entry.asal_kop || ''),
      source: 'manual',
    };
  });
}

// Rekap dapat berupa baris TOTAL berlabel atau baris angka-only pada akhir tabel.
// Jangan salah menganggap transaksi/note sebagai footer: identitas transaksi harus kosong.
export function isReconciliationFooter(raw, hasDataRows) {
  const identity = [
    'transaction_date',
    'pic_name',
    'department_name',
    'account_code',
    'reference_no',
    'period',
  ];
  const grandTotalIdentity = identity.some((field) => /^grand\s+total$/i.test(raw[field]));
  if (
    hasDataRows &&
    grandTotalIdentity &&
    identity.every((field) => !raw[field] || /^grand\s+total$/i.test(raw[field])) &&
    !raw.description &&
    !raw.account_name &&
    [raw.debit, raw.credit, raw.reported_balance].some(Boolean)
  )
    return true;
  if (
    !hasDataRows ||
    [
      'transaction_date',
      'pic_name',
      'department_name',
      'account_code',
      'reference_no',
      'period',
    ].some((field) => raw[field] && !/^[-–—]+$/.test(raw[field]))
  )
    return false;
  const label = `${raw.description} ${raw.account_name}`.trim();
  const hasFooterLabel = /^(total|jumlah|saldo akhir|subtotal|grand total|rekap)\b/i.test(
    label
  );
  const values = [raw.debit, raw.credit, raw.reported_balance].filter(Boolean);
  if (hasFooterLabel) return values.length >= 1;
  return (
    !label && values.length === 3 && values.every((value) => parseAmount(value) !== null)
  );
}

export async function parseOfficialWorkbook(buffer, opts) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4)
    throw new Error('Bukan workbook Excel valid');
  const book = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  if (!Array.isArray(book.SheetNames) || !book.SheetNames.length)
    throw new Error('Workbook tidak memiliki worksheet');
  if (book.SheetNames.length > 40)
    throw new Error('Terlalu banyak worksheet (maksimal 40)');
  const sheet = book.Sheets[opts.sheet_name];
  if (!sheet) throw new Error('Worksheet tidak ditemukan pada file asli');
  const sheetRows = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: true,
  });
  if (sheetRows.length > 20001) throw new Error('Excel melebihi batas 20.000 baris');
  if (sheetRows.length <= opts.header_row)
    throw new Error('Tidak ada baris data setelah header');
  const rows = [];
  const adjustments = opts.row_adjustments || {
    edits: [],
    skipped_rows: [],
    opening_row: null,
  };
  const edits = new Map(adjustments.edits.map((entry) => [entry.row_number, entry.values]));
  const skipped = new Set(adjustments.skipped_rows);
  const addressed = new Set([
    ...edits.keys(),
    ...skipped,
    ...(adjustments.opening_row ? [adjustments.opening_row] : []),
  ]);
  const found = new Set();
  let footer = null;
  for (let line = opts.header_row + 1; line <= sheetRows.length; line++) {
    const row = {
      getCell(index) {
        return { value: sheetRows[line - 1]?.[index - 1] ?? null };
      },
    };
    const raw = Object.fromEntries(
      FIELD_NAMES.map((field) => [
        field,
        opts.column_mapping[field]
          ? valueText(row.getCell(columnIndex(opts.column_mapping[field])).value)
          : '',
      ])
    );
    if (Object.values(raw).every((value) => !value || /^[-–—]+$/.test(value))) continue;
    if (addressed.has(line)) found.add(line);
    if (skipped.has(line)) continue;
    if (isReconciliationFooter(raw, rows.length > 0)) {
      footer = { row_number: line, raw };
      // Jangan diam-diam membuang transaksi jika ada subtotal di tengah tabel.
      for (let after = line + 1; after <= sheetRows.length; after++) {
        const next = {
          getCell(index) {
            return { value: sheetRows[after - 1]?.[index - 1] ?? null };
          },
        };
        const dateValue = opts.column_mapping.transaction_date
          ? next.getCell(columnIndex(opts.column_mapping.transaction_date)).value
          : null;
        const date = valueText(dateValue);
        const content = [
          'pic_name',
          'account_code',
          'description',
          'debit',
          'credit',
          'depo_cabang',
        ].some(
          (field) =>
            opts.column_mapping[field] &&
            valueText(next.getCell(columnIndex(opts.column_mapping[field])).value)
        );
        const hasIdentity = ['pic_name', 'department_name', 'account_code'].some(
          (field) =>
            opts.column_mapping[field] &&
            valueText(next.getCell(columnIndex(opts.column_mapping[field])).value)
        );
        const hasAmount = ['debit', 'credit'].some(
          (field) =>
            opts.column_mapping[field] &&
            valueText(next.getCell(columnIndex(opts.column_mapping[field])).value) &&
            parseAmount(next.getCell(columnIndex(opts.column_mapping[field])).value) !==
              null
        );
        if (
          date &&
          content &&
          (parseDate(dateValue) || /^\d/.test(date) || (hasIdentity && hasAmount))
        )
          throw new Error(
            `Baris transaksi ditemukan setelah rekap pada baris ${after}; pilih sheet/rentang yang tepat`
          );
      }
      break;
    }
    if (!raw.transaction_date && !raw.description && !raw.account_code && !raw.pic_name)
      continue;
    rows.push(
      makeRow(
        row,
        opts.column_mapping,
        line,
        opts.report_year,
        opts.report_month,
        rows.length === 0,
        edits.get(line),
        adjustments.opening_row ? line === adjustments.opening_row : null
      )
    );
  }
  if (!rows.length) throw new Error('File tidak berisi transaksi atau saldo awal');
  if ([...addressed].some((line) => !found.has(line)))
    throw new Error('Baris yang diubah tidak ditemukan dalam data Excel');
  if (
    adjustments.opening_row &&
    !rows.some(
      (row) => row.row_number === adjustments.opening_row && row.reported_balance !== null
    )
  )
    throw new Error('Saldo awal yang dipilih harus memiliki nilai saldo yang valid');
  return { rows, footer };
}

function formatCents(cents) {
  const absolute = cents < 0n ? -cents : cents;
  return `${cents < 0n ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`;
}

function sumCents(rows, field) {
  return rows.reduce((total, row) => total + decimalCents(row[field]), 0n);
}

// Pemeriksaan ini hanya layak bila ada satu saldo awal pada urutan pertama,
// semua mutasi terbaca, dan tanggal tersusun. Saldo Excel tidak dipakai menghitung mutasi.
export function inspectRunningBalances(rows) {
  const opening = rows.filter((row) => row.record_type === 'opening_balance');
  const unknown = (reason) => ({
    status: 'unverifiable',
    reason,
    checked_rows: 0,
    mismatches: [],
    expected_end_balance: null,
  });
  if (opening.length !== 1 || rows[0] !== opening[0])
    return unknown('Perlu tepat satu saldo awal pada baris pertama');
  if (opening[0].reported_balance === null)
    return unknown('Saldo awal tidak mencantumkan saldo terlapor');
  if (
    rows.some(
      (row) =>
        !row.transaction_date ||
        row.debit === null ||
        row.credit === null ||
        row.debit.startsWith('-') ||
        row.credit.startsWith('-')
    )
  ) {
    return unknown('Tanggal atau nominal mutasi tidak valid');
  }
  if (
    rows.some(
      (row, index) => index > 0 && row.transaction_date < rows[index - 1].transaction_date
    )
  ) {
    return unknown('Tanggal tidak terurut, saldo berjalan tidak bisa dipastikan');
  }
  let running = decimalCents(opening[0].reported_balance);
  const mismatches = [];
  let checked = 0;
  let missing = 0;
  for (const row of rows.slice(1)) {
    running += decimalCents(row.debit) - decimalCents(row.credit);
    if (row.reported_balance === null) {
      missing++;
      continue;
    }
    checked++;
    const reported = decimalCents(row.reported_balance);
    if (reported !== running)
      mismatches.push({
        row_number: row.row_number,
        expected: formatCents(running),
        reported: formatCents(reported),
        difference: formatCents(reported - running),
      });
  }
  return {
    status: mismatches.length ? 'mismatch' : missing ? 'unverifiable' : 'verified',
    reason: mismatches.length
      ? `${mismatches.length} saldo berjalan berbeda dari perhitungan`
      : missing
        ? `${missing} baris tidak memiliki saldo terlapor`
        : 'Saldo berjalan konsisten',
    checked_rows: checked,
    mismatches,
    expected_end_balance: formatCents(running),
  };
}

export function inspectReconciliation(rows, footer) {
  const transactions = rows.filter((row) => row.record_type === 'transaction');
  const validMoney = rows.every(
    (row) =>
      row.debit !== null &&
      row.credit !== null &&
      !row.debit.startsWith('-') &&
      !row.credit.startsWith('-')
  );
  const balanceChecks = inspectRunningBalances(rows);
  if (!validMoney)
    return {
      status: 'unverifiable',
      reason: 'Nominal mutasi tidak valid',
      balance_checks: balanceChecks,
    };

  const transactionTotals = {
    debit: sumCents(transactions, 'debit'),
    credit: sumCents(transactions, 'credit'),
  };
  const allTotals = { debit: sumCents(rows, 'debit'), credit: sumCents(rows, 'credit') };
  if (!footer)
    return {
      status: 'unverifiable',
      reason: 'Baris rekap tidak dikenali; saldo akhir belum diverifikasi',
      balance_checks: balanceChecks,
      totals: {
        transactions: {
          debit: formatCents(transactionTotals.debit),
          credit: formatCents(transactionTotals.credit),
        },
      },
    };

  const footerDebit = parseAmount(footer.raw.debit);
  const footerCredit = parseAmount(footer.raw.credit);
  const footerBalance = footer.raw.reported_balance
    ? parseAmount(footer.raw.reported_balance)
    : null;
  if (
    footerDebit === null ||
    footerCredit === null ||
    (footer.raw.reported_balance && footerBalance === null)
  ) {
    return {
      status: 'unverifiable',
      reason: 'Nominal rekap tidak dapat dibaca',
      footer_row: footer.row_number,
      balance_checks: balanceChecks,
    };
  }
  const claimedDebit = decimalCents(footerDebit);
  const claimedCredit = decimalCents(footerCredit);
  const withOpening =
    allTotals.debit === claimedDebit && allTotals.credit === claimedCredit;
  const transactionsOnly =
    transactionTotals.debit === claimedDebit && transactionTotals.credit === claimedCredit;
  const scope =
    withOpening && !transactionsOnly
      ? 'including_opening'
      : transactionsOnly
        ? 'transactions_only'
        : null;
  const totals = {
    footer: { debit: footerDebit, credit: footerCredit, balance: footerBalance },
    including_opening: {
      debit: formatCents(allTotals.debit),
      credit: formatCents(allTotals.credit),
    },
    transactions_only: {
      debit: formatCents(transactionTotals.debit),
      credit: formatCents(transactionTotals.credit),
    },
    matched_scope: scope,
  };
  if (!scope)
    return {
      status: 'unverifiable',
      reason:
        'Total rekap berbeda dari kedua perhitungan; periksa apakah laporan bersifat kumulatif/parsial',
      footer_row: footer.row_number,
      totals_match: false,
      totals,
      balance_checks: balanceChecks,
    };

  const balanceMatched =
    footerBalance === null || balanceChecks.expected_end_balance === null
      ? null
      : decimalCents(footerBalance) === decimalCents(balanceChecks.expected_end_balance);
  if (balanceChecks.status === 'mismatch' || balanceMatched === false)
    return {
      status: 'mismatch',
      reason:
        'Total debet/kredit cocok, tetapi ada selisih saldo berjalan atau saldo rekap',
      footer_row: footer.row_number,
      totals_match: true,
      footer_balance_match: balanceMatched,
      totals,
      balance_checks: balanceChecks,
    };
  return {
    status: 'matched',
    reason:
      balanceChecks.status === 'verified' && balanceMatched === true
        ? 'Total debet/kredit, saldo akhir, dan saldo berjalan konsisten'
        : 'Total debet/kredit cocok; pemeriksaan saldo berjalan/akhir masih terbatas',
    footer_row: footer.row_number,
    totals_match: true,
    footer_balance_match: balanceMatched,
    totals,
    balance_checks: balanceChecks,
  };
}

export function inspectPreviousPeriodBalance(
  currentOpeningBalance,
  previousRows,
  previousReport
) {
  const result = {
    status: 'not_available',
    reason: '',
    current_opening_balance: currentOpeningBalance,
    previous_ending_balance: null,
    difference: null,
    previous_report: previousReport
      ? { year: previousReport.year, month: previousReport.month }
      : null,
  };

  if (currentOpeningBalance === null || currentOpeningBalance === undefined) {
    result.reason = 'File tidak mencantumkan saldo awal';
    return result;
  }
  if (!previousReport) {
    result.reason = 'Laporan bulan sebelumnya belum tersimpan';
    return result;
  }

  const openings = previousRows.filter((row) => row.record_type === 'opening_balance');
  if (openings.length !== 1 || openings[0].reported_balance === null) {
    result.reason = 'Saldo awal laporan bulan sebelumnya belum tersedia';
    return result;
  }

  const previousEnding = previousRows
    .filter((row) => row.record_type === 'transaction')
    .reduce(
      (balance, row) => balance + decimalCents(row.debit) - decimalCents(row.credit),
      decimalCents(openings[0].reported_balance)
    );
  const currentOpening = decimalCents(currentOpeningBalance);
  const difference = currentOpening - previousEnding;
  result.previous_ending_balance = formatCents(previousEnding);
  result.difference = formatCents(difference);
  result.status = difference === 0n ? 'matched' : 'mismatch';
  result.reason =
    difference === 0n
      ? 'Saldo awal sama dengan saldo akhir bulan sebelumnya'
      : 'Saldo awal berbeda dengan saldo akhir bulan sebelumnya';
  return result;
}
