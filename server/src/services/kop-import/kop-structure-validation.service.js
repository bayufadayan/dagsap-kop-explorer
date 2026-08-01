import XLSX from 'xlsx';
import { AppError } from '#errors/app.error';
import {
  CANONICAL_FIELDS,
  HEADER_ALIASES,
  MAX_HEADER_SCAN_ROWS,
  MIN_HEADER_MATCHES,
} from '#constants/kop-import.constants';

export const normalizeHeader = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s.,\-/]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');

const aliasMap = new Map();
for (const [canonical, aliases] of Object.entries(HEADER_ALIASES)) {
  for (const alias of aliases) aliasMap.set(normalizeHeader(alias), canonical);
}

const getSheetRows = (workbook, sheetName) =>
  XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
    header: 1,
    raw: true,
    defval: null,
    blankrows: true,
  });

const buildSheetPreviews = (workbook) =>
  workbook.SheetNames.map((name) => ({
    name,
    preview: getSheetRows(workbook, name)
      .slice(0, 5)
      .map((row, index) => ({ rowNumber: index + 1, values: row.slice(0, 15) })),
  }));

const detectHeaderCandidates = (rows) =>
  rows.slice(0, MAX_HEADER_SCAN_ROWS).map((row, index) => {
    const matches = [
      ...new Set(row.map((value) => aliasMap.get(normalizeHeader(value))).filter(Boolean)),
    ];
    return { rowNumber: index + 1, score: matches.length, matches };
  });

const inspectHeaders = (headerRow) => {
  const matchesByCanonical = new Map();
  const additionalHeaders = [];

  headerRow.forEach((value, columnIndex) => {
    const normalized = normalizeHeader(value);
    if (!normalized) return;
    const canonical = aliasMap.get(normalized);
    if (!canonical) {
      additionalHeaders.push({ columnIndex, header: String(value) });
      return;
    }
    const matches = matchesByCanonical.get(canonical) || [];
    matches.push(columnIndex);
    matchesByCanonical.set(canonical, matches);
  });

  const missingHeaders = CANONICAL_FIELDS.filter((field) => !matchesByCanonical.has(field));
  const duplicateHeaders = [...matchesByCanonical.entries()]
    .filter(([, indexes]) => indexes.length > 1)
    .map(([field, columnIndexes]) => ({ field, columnIndexes }));
  const mapping = Object.fromEntries(
    [...matchesByCanonical.entries()]
      .filter(([, indexes]) => indexes.length === 1)
      .map(([field, indexes]) => [field, indexes[0]])
  );

  return { mapping, missingHeaders, duplicateHeaders, additionalHeaders };
};

const validateManualMapping = (mapping, columnCount) => {
  const issues = [];
  const indexes = [];
  for (const field of CANONICAL_FIELDS) {
    const index = mapping?.[field];
    if (!Number.isInteger(index))
      issues.push({ field, message: 'Index kolom wajib berupa integer' });
    else if (index < 0 || index >= columnCount) {
      issues.push({
        field,
        message: `Index kolom harus berada pada rentang 0-${Math.max(columnCount - 1, 0)}`,
      });
    } else indexes.push(index);
  }
  if (new Set(indexes).size !== indexes.length) {
    issues.push({
      field: 'columnMapping',
      message: 'Satu index tidak boleh digunakan oleh dua field',
    });
  }
  if (issues.length) throw new AppError('Column mapping tidak valid.', 400, { issues });
  return Object.fromEntries(CANONICAL_FIELDS.map((field) => [field, mapping[field]]));
};

const isMappedRowEmpty = (row, mapping) =>
  CANONICAL_FIELDS.every((field) => {
    const value = row[mapping[field]];
    return value === null || value === undefined || String(value).trim() === '';
  });

const resemblesHeader = (row) => {
  const matches = new Set(row.map((value) => aliasMap.get(normalizeHeader(value))).filter(Boolean));
  return matches.size >= MIN_HEADER_MATCHES;
};

const determineBoundary = (rows, mapping, headerRowNumber, requestedEndRowNumber) => {
  const firstDataIndex = headerRowNumber;
  if (requestedEndRowNumber !== undefined && requestedEndRowNumber !== null) {
    if (
      !Number.isInteger(requestedEndRowNumber) ||
      requestedEndRowNumber <= headerRowNumber ||
      requestedEndRowNumber > rows.length
    ) {
      throw new AppError('endRowNumber berada di luar rentang data sheet.', 400);
    }
    return { endRowNumber: requestedEndRowNumber, ambiguous: false };
  }

  let endRowNumber = rows.length;
  let firstBlankRowNumber = null;
  let ambiguous = false;
  for (let index = firstDataIndex; index < rows.length; index += 1) {
    const row = rows[index] || [];
    if (resemblesHeader(row)) {
      endRowNumber = index;
      break;
    }
    if (isMappedRowEmpty(row, mapping)) {
      firstBlankRowNumber = index + 1;
      endRowNumber = index;
      const laterHasData = rows
        .slice(index + 1)
        .some((laterRow) => !isMappedRowEmpty(laterRow || [], mapping));
      ambiguous = laterHasData;
      break;
    }
  }
  return { endRowNumber, firstBlankRowNumber, ambiguous };
};

export const analyzeWorkbookStructure = (workbook, selection = {}) => {
  const sheets = buildSheetPreviews(workbook);
  let sheetName = selection.sheetName;
  if (sheetName && !workbook.SheetNames.includes(sheetName)) {
    throw new AppError('Sheet tidak ditemukan.', 400, { availableSheets: workbook.SheetNames });
  }
  if (!sheetName) {
    sheetName = workbook.SheetNames.find((name) => name.trim().toLowerCase() === 'kop');
    if (!sheetName && workbook.SheetNames.length === 1) sheetName = workbook.SheetNames[0];
  }
  if (!sheetName) {
    return { status: 'needs_sheet_selection', analysis: { sheets }, warnings: [] };
  }

  const rows = getSheetRows(workbook, sheetName);
  const headerCandidates = detectHeaderCandidates(rows);
  let headerRowNumber = selection.headerRowNumber;
  if (headerRowNumber !== undefined && headerRowNumber !== null) {
    if (
      !Number.isInteger(headerRowNumber) ||
      headerRowNumber < 1 ||
      headerRowNumber > rows.length
    ) {
      throw new AppError('headerRowNumber berada di luar rentang sheet.', 400);
    }
  } else {
    const qualified = headerCandidates.filter((candidate) => candidate.score >= MIN_HEADER_MATCHES);
    const bestScore = Math.max(0, ...qualified.map((candidate) => candidate.score));
    const best = qualified.filter((candidate) => candidate.score === bestScore);
    if (best.length !== 1) {
      return {
        status: 'needs_header_selection',
        selectedSheet: sheetName,
        analysis: { sheets, headerCandidates },
        warnings: [],
      };
    }
    headerRowNumber = best[0].rowNumber;
  }

  const headerRow = rows[headerRowNumber - 1] || [];
  const headerInspection = inspectHeaders(headerRow);
  let columnMapping = selection.columnMapping;
  const sheetColumnCount = Math.max(0, ...rows.map((row) => row.length));
  if (columnMapping) columnMapping = validateManualMapping(columnMapping, sheetColumnCount);
  else columnMapping = headerInspection.mapping;

  const warnings = headerInspection.additionalHeaders.length
    ? [
        {
          code: 'ADDITIONAL_HEADERS',
          message: 'Kolom tambahan akan diabaikan.',
          columns: headerInspection.additionalHeaders,
        },
      ]
    : [];
  if (
    !selection.columnMapping &&
    (headerInspection.missingHeaders.length || headerInspection.duplicateHeaders.length)
  ) {
    return {
      status: 'needs_column_mapping',
      selectedSheet: sheetName,
      headerRowNumber,
      columnMapping,
      analysis: { sheets, headerCandidates, ...headerInspection },
      warnings,
    };
  }

  const boundary = determineBoundary(rows, columnMapping, headerRowNumber, selection.endRowNumber);
  if (boundary.ambiguous) {
    return {
      status: 'needs_table_boundary',
      selectedSheet: sheetName,
      headerRowNumber,
      columnMapping,
      analysis: { sheets, headerCandidates, ...headerInspection, boundary },
      warnings,
    };
  }

  const stagingRows = [];
  for (let index = headerRowNumber; index < boundary.endRowNumber; index += 1) {
    const row = rows[index] || [];
    if (isMappedRowEmpty(row, columnMapping)) continue;
    stagingRows.push({
      excelRowNumber: index + 1,
      rawData: Object.fromEntries(
        CANONICAL_FIELDS.map((field) => [field, row[columnMapping[field]] ?? null])
      ),
    });
  }
  if (!stagingRows.length) throw new AppError('Data tidak ditemukan', 400);

  return {
    status: 'structure_validated',
    selectedSheet: sheetName,
    headerRowNumber,
    endRowNumber: boundary.endRowNumber,
    columnMapping,
    stagingRows,
    analysis: { sheets, headerCandidates, ...headerInspection, boundary },
    warnings,
  };
};
