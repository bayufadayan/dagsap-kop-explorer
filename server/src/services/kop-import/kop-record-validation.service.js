import XLSX from 'xlsx';
import { CANONICAL_FIELDS, REQUIRED_VALUE_FIELDS } from '#constants/kop-import.constants';

const cleanText = (value) => {
  if (value === null || value === undefined) return '';
  return String(value).trim().replace(/\s+/g, ' ');
};

const isValidDateParts = (year, month, day) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
};

const formatDateParts = (year, month, day) =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

export const normalizeDate = (value) => {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return formatDateParts(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed && isValidDateParts(parsed.y, parsed.m, parsed.d)) {
      return formatDateParts(parsed.y, parsed.m, parsed.d);
    }
    return null;
  }

  const text = cleanText(value);
  if (!text) return null;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.exec(text);
  if (isoMatch) {
    const [, year, month, day] = isoMatch.map(Number);
    return isValidDateParts(year, month, day) ? formatDateParts(year, month, day) : null;
  }
  let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (match) {
    const [, year, month, day] = match.map(Number);
    return isValidDateParts(year, month, day) ? formatDateParts(year, month, day) : null;
  }
  match = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(text);
  if (match) {
    const [, day, month, year] = match.map(Number);
    return isValidDateParts(year, month, day) ? formatDateParts(year, month, day) : null;
  }
  return null;
};

export const normalizeNominal = (value, emptyValue = null) => {
  if (value === null || value === undefined || String(value).trim() === '') return emptyValue;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;

  let text = String(value).trim().replace(/\s+/g, '');
  if (!/^-?[\d.,]+$/.test(text)) return null;
  const lastDot = text.lastIndexOf('.');
  const lastComma = text.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    const decimalSeparator = lastDot > lastComma ? '.' : ',';
    const thousandsSeparator = decimalSeparator === '.' ? ',' : '.';
    text = text.split(thousandsSeparator).join('').replace(decimalSeparator, '.');
  } else if (lastComma >= 0) {
    const decimals = text.length - lastComma - 1;
    text = decimals === 1 || decimals === 2 ? text.replace(',', '.') : text.replace(/,/g, '');
  } else if (lastDot >= 0) {
    const decimals = text.length - lastDot - 1;
    if (decimals === 3 && /^-?\d{1,3}(\.\d{3})+$/.test(text)) text = text.replace(/\./g, '');
  }
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
};

const error = (field, code, message) => ({ field, code, message });

export const validateAndNormalizeRecord = (rawData) => {
  const normalizedData = {};
  for (const field of CANONICAL_FIELDS) {
    normalizedData[field] = rawData?.[field] ?? null;
  }

  normalizedData.tanggal = normalizeDate(normalizedData.tanggal);
  for (const field of [
    'pic',
    'departement',
    'no_akun',
    'nama_akun',
    'keterangan',
    'reference_no',
  ]) {
    normalizedData[field] = cleanText(normalizedData[field]);
  }
  normalizedData.reference_no = normalizedData.reference_no || null;
  normalizedData.debet = normalizeNominal(normalizedData.debet, 0);
  normalizedData.kredit = normalizeNominal(normalizedData.kredit, 0);
  normalizedData.saldo = normalizeNominal(normalizedData.saldo, null);
  normalizedData.periode = cleanText(normalizedData.periode).toUpperCase();

  const errors = [];
  for (const field of REQUIRED_VALUE_FIELDS) {
    if (normalizedData[field] === null || normalizedData[field] === '') {
      errors.push(error(field, 'REQUIRED', `${field} wajib diisi`));
    }
  }
  if (
    !normalizedData.tanggal &&
    rawData?.tanggal !== null &&
    rawData?.tanggal !== undefined &&
    rawData?.tanggal !== ''
  ) {
    errors.push(error('tanggal', 'INVALID_DATE', 'Tanggal tidak valid'));
  }
  for (const field of ['debet', 'kredit', 'saldo']) {
    if (normalizedData[field] === null || !Number.isFinite(normalizedData[field])) {
      errors.push(error(field, 'INVALID_NUMBER', `${field} harus berupa angka yang valid`));
    }
  }
  if (
    Number.isFinite(normalizedData.debet) &&
    Number.isFinite(normalizedData.kredit) &&
    normalizedData.debet <= 0 &&
    normalizedData.kredit <= 0
  ) {
    errors.push(
      error(
        'debet',
        'DEBET_OR_KREDIT_REQUIRED',
        'Salah satu debet atau kredit harus lebih besar dari nol'
      )
    );
    errors.push(
      error(
        'kredit',
        'DEBET_OR_KREDIT_REQUIRED',
        'Salah satu debet atau kredit harus lebih besar dari nol'
      )
    );
  }
  if (!['I', 'II', 'III', 'IV'].includes(normalizedData.periode)) {
    errors.push(error('periode', 'INVALID_PERIOD', 'Periode hanya boleh I, II, III, atau IV'));
  }

  return { normalizedData, errors };
};
