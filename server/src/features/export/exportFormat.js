import { AppError } from '../../shared/AppError.js';

export const EXPORT_MAX_ROWS = 1048572;
export const EXPORT_PAGE_SIZE = 100;

// Preserve SQL DECIMAL precision. Excel has ~15 significant decimal digits.
export function moneyCell(value) {
  if (value === null || value === undefined) return null;
  const original = String(value);
  if (!/^-?\d+\.\d{2}$/.test(original))
    throw new Error('Format DECIMAL transaksi tidak valid');
  const significant =
    original.replace(/^-/, '').split('.')[0].replace(/^0+/, '').length + 2;
  return significant <= 15 ? Number(original) : original;
}

export function safeExcelText(value) {
  // eslint-disable-next-line no-control-regex
  const text = String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  return /^[\s]*[=+@-]/.test(text) ? `'${text}` : text;
}

export function exportTransactionRow(row) {
  return [
    row.transaction_date,
    safeExcelText(row.pic_name),
    safeExcelText(row.department?.name),
    safeExcelText(row.account?.code),
    safeExcelText(row.account?.name),
    safeExcelText(row.description),
    safeExcelText(row.reference_no),
    moneyCell(row.debit),
    moneyCell(row.credit),
    moneyCell(row.reported_balance),
    safeExcelText(row.period),
    safeExcelText(row.depo_cabang),
    safeExcelText(row.asal_kop),
    row.id,
    row.version,
    row.record_type,
    row.report?.year ?? null,
    row.report?.month ?? null,
    row.report?.id ?? null,
  ];
}

export async function collectExportRows(actor, filters, readPage) {
  const first = await readPage(actor, { ...filters, page: 1, limit: EXPORT_PAGE_SIZE });
  if (first.pagination.total > EXPORT_MAX_ROWS) {
    throw new AppError(
      `Hasil filter lebih dari ${EXPORT_MAX_ROWS.toLocaleString('id-ID')} baris. Sempitkan filter sebelum export.`,
      422,
      'EXPORT_LIMIT'
    );
  }
  const rows = [...first.data];
  const totalPages = Math.ceil(first.pagination.total / EXPORT_PAGE_SIZE);
  for (let page = 2; page <= totalPages; page++) {
    const next = await readPage(actor, { ...filters, page, limit: EXPORT_PAGE_SIZE });
    rows.push(...next.data);
  }
  if (
    rows.length !== first.pagination.total ||
    new Set(rows.map((row) => row.id)).size !== rows.length
  ) {
    throw new AppError(
      'Data berubah selama export. Silakan ulangi agar tidak ada baris terlewat.',
      409,
      'EXPORT_DATA_CHANGED'
    );
  }
  return rows;
}
