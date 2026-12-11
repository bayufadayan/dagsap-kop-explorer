// Parser untuk inspeksi Excel lokal. Tidak mengubah database dan tidak memvalidasi master MySQL.
export const IMPORT_FIELDS = [
  {
    key: "transaction_date",
    label: "Tanggal",
    required: true,
    aliases: ["tanggal", "tgl", "tanggal transaksi", "date"],
  },
  { key: "pic_name", label: "PIC", aliases: ["pic", "nama pic", "penanggung jawab"] },
  {
    key: "department_name",
    label: "Divisi",
    aliases: ["divisi", "division", "departement", "department", "dept"],
  },
  {
    key: "account_code",
    label: "No Akun",
    aliases: ["no akun", "no. akun", "nomor akun", "kode akun"],
  },
  { key: "account_name", label: "Nama Akun", aliases: ["nama akun", "akun"] },
  {
    key: "description",
    label: "Keterangan",
    required: true,
    aliases: ["keterangan", "uraian", "description", "deskripsi"],
  },
  {
    key: "reference_no",
    label: "Reference No.",
    aliases: ["reference no", "reference no.", "referensi", "nomor referensi", "ref no"],
  },
  {
    key: "debit",
    label: "Debet",
    required: true,
    aliases: ["debet", "debit", "debet rp", "debit rp"],
  },
  {
    key: "credit",
    label: "Kredit",
    required: true,
    aliases: ["kredit", "credit", "kredit rp", "credit rp"],
  },
  { key: "reported_balance", label: "Saldo", aliases: ["saldo", "balance", "saldo rp"] },
  { key: "period", label: "Periode", required: true, aliases: ["periode", "period"] },
  {
    key: "depo_cabang",
    label: "Departemen",
    aliases: ["departemen", "depo/cabang", "depo cabang", "depo", "cabang", "branch"],
  },
];

export function textValue(value) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date)
    return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(value.getUTCDate()).padStart(2, "0")}`;
  if (typeof value === "object") {
    if (value.result !== undefined && value.result !== null) return textValue(value.result);
    if (Array.isArray(value.richText))
      return value.richText.map((part) => part.text || "").join("");
    if (value.text !== undefined) return String(value.text);
    return ""; // Formula tanpa cached result tidak boleh dianggap 0.
  }
  return String(value).trim();
}

function normalizedHeader(value) {
  return textValue(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function columnNumber(label) {
  if (!/^[A-Z]{1,3}$/i.test(label || "")) return 0;
  return label
    .toUpperCase()
    .split("")
    .reduce((number, char) => number * 26 + char.charCodeAt(0) - 64, 0);
}

export function columnLabel(number) {
  let n = number;
  let result = "";
  while (n > 0) {
    n--;
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26);
  }
  return result;
}

function getCell(row, label) {
  const index = columnNumber(label);
  return index ? row.getCell(index).value : null;
}

export function adaptWorkbook(workbook, parser) {
  const worksheets = workbook.SheetNames.map((name) => {
    const rows = parser.utils.sheet_to_json(workbook.Sheets[name], {
      header: 1,
      raw: true,
      defval: null,
      blankrows: true,
    });

    return {
      name,
      rowCount: rows.length,
      getRow(rowNumber) {
        const values = rows[rowNumber - 1] || [];
        return {
          cellCount: values.length,
          getCell(columnNumber) {
            return { value: values[columnNumber - 1] ?? null };
          },
        };
      },
    };
  });

  return {
    worksheets,
    getWorksheet(name) {
      return worksheets.find((sheet) => sheet.name === name) || null;
    },
  };
}

export function getMapping(worksheet, headerRow) {
  const mapping = {};
  const row = worksheet.getRow(headerRow);
  for (let index = 1; index <= Math.min(100, row.cellCount || 0); index++) {
    const header = normalizedHeader(row.getCell(index).value);
    const found = IMPORT_FIELDS.find((field) =>
      field.aliases.some((alias) => normalizedHeader(alias) === header),
    );
    if (found && !mapping[found.key]) mapping[found.key] = columnLabel(index);
  }
  return mapping;
}

export function detectHeader(worksheet) {
  let best = { headerRow: 1, mapping: {}, score: 0 };
  for (let line = 1; line <= Math.min(30, worksheet.rowCount); line++) {
    const mapping = getMapping(worksheet, line);
    const score = Object.keys(mapping).length;
    if (score > best.score) best = { headerRow: line, mapping, score };
  }
  return best;
}

export function chooseSheet(workbook) {
  const kopSheet = workbook.worksheets.find((sheet) => /^kop$/i.test(sheet.name.trim()));
  if (kopSheet) {
    const candidate = detectHeader(kopSheet);
    const hasRequiredFields = IMPORT_FIELDS.filter((field) => field.required).every(
      (field) => candidate.mapping[field.key],
    );
    if (hasRequiredFields) return { sheetName: kopSheet.name, ...candidate };
  }

  let selected = null;
  for (const sheet of workbook.worksheets) {
    const candidate = detectHeader(sheet);
    if (!selected || candidate.score > selected.score) {
      selected = { sheetName: sheet.name, ...candidate };
    }
  }
  return selected || { sheetName: "", headerRow: 1, mapping: {}, score: 0 };
}

export function parseDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return textValue(value);
  if (typeof value === "number" && value > 1 && value < 100000) {
    const date = new Date(Math.round((value - 25569) * 86400000));
    return textValue(date);
  }
  const text = textValue(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const date = new Date(`${text}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && textValue(date) === text ? text : null;
  }
  const match = text.match(/^(\d{1,2})[\s\-/]([\p{L}]{3,9}|\d{1,2})[\s\-/](\d{2}|\d{4})$/u);
  if (!match) return null;
  const monthMap = {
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
  const monthToken = match[2].toLowerCase();
  const month = /^\d+$/.test(monthToken) ? Number(monthToken) : monthMap[monthToken];
  const year = match[3].length === 2 ? 2000 + Number(match[3]) : Number(match[3]);
  const day = Number(match[1]);
  if (!month || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? textValue(date)
    : null;
}

export function parseAmount(value) {
  if (value === null || value === undefined || (typeof value === "string" && !value.trim()))
    return "0.00";
  if (typeof value === "object") {
    if (value.result === undefined || value.result === null) return null;
    value = value.result;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value) || Math.abs(value) >= Number.MAX_SAFE_INTEGER) return null;
    const rounded = Number(value.toFixed(2));
    const tolerance = Math.min(Number.EPSILON * Math.max(1, Math.abs(value)) * 2, 0.000001);
    if (Math.abs(value - rounded) > tolerance) return null;
    return rounded.toFixed(2);
  }
  let input = String(value)
    .trim()
    .replace(/^(?:Rp\.?\s*)/i, "")
    .replace(/\s/g, "");
  if (/^\(.*\)$/.test(input)) input = `-${input.slice(1, -1)}`;
  if (!/^-?[\d.,]+$/.test(input)) return null;
  const negative = input.startsWith("-");
  input = input.replace("-", "");
  const dot = input.lastIndexOf(".");
  const comma = input.lastIndexOf(",");
  let decimal = "";
  let integer = input;
  if (dot >= 0 && comma >= 0) {
    const separator = Math.max(dot, comma);
    decimal = input.slice(separator + 1);
    integer = input.slice(0, separator).replace(/[.,]/g, "");
  } else if (comma >= 0 || dot >= 0) {
    const separator = Math.max(dot, comma);
    const suffix = input.slice(separator + 1);
    if (suffix.length === 1 || suffix.length === 2) {
      decimal = suffix;
      integer = input.slice(0, separator).replace(/[.,]/g, "");
    } else if (suffix.length === 3 && !/[.,]/.test(suffix)) {
      integer = input.replace(/[.,]/g, "");
    } else return null;
  }
  if (!/^\d+$/.test(integer) || (decimal && !/^\d{1,2}$/.test(decimal))) return null;
  integer = integer.replace(/^0+(?=\d)/, "");
  if (integer.length > 16) return null;
  return `${negative ? "-" : ""}${integer}.${decimal.padEnd(2, "0")}`;
}

export function inspectRows(worksheet, headerRow, mapping, year, month, adjustments = {}) {
  const validPeriod =
    Number(year) >= 2000 && Number(year) <= 2100 && Number(month) >= 1 && Number(month) <= 12;
  const start = validPeriod
    ? new Date(Date.UTC(Number(year), Number(month) - 2, 29)).toISOString().slice(0, 10)
    : null;
  const end = validPeriod
    ? new Date(Date.UTC(Number(year), Number(month) - 1, 28)).toISOString().slice(0, 10)
    : null;
  const missing = IMPORT_FIELDS.filter((field) => field.required && !mapping[field.key]).map(
    (field) => field.label,
  );
  if (missing.length)
    return {
      rows: [],
      warnings: [`Mapping wajib belum lengkap: ${missing.join(", ")}`],
      totals: null,
      footerSummary: null,
      counts: null,
      ready: false,
    };
  if (
    new Set(Object.values(mapping).filter(Boolean)).size !==
    Object.values(mapping).filter(Boolean).length
  )
    return {
      rows: [],
      warnings: ["Satu kolom Excel tidak boleh dipetakan ke dua field."],
      totals: null,
      footerSummary: null,
      counts: null,
      ready: false,
    };
  const rows = [];
  const warnings = [];
  let footerFound = false;
  let footerSummary = null;
  let skippedBlank = 0;
  for (let line = headerRow + 1; line <= Math.min(worksheet.rowCount, 20001); line++) {
    const source = worksheet.getRow(line);
    const raw = Object.fromEntries(
      IMPORT_FIELDS.map((field) => [field.key, getCell(source, mapping[field.key])]),
    );
    Object.assign(raw, adjustments.edits?.[line] || {});
    const text = Object.fromEntries(
      IMPORT_FIELDS.map((field) => [field.key, textValue(raw[field.key])]),
    );
    if (Object.values(text).every((value) => !value || /^[-–—]+$/.test(value))) {
      skippedBlank++;
      continue;
    }
    const footerText = `${text.description} ${text.account_name}`.trim().toLowerCase();
    const footerHasNoIdentity = ![
      "transaction_date",
      "pic_name",
      "department_name",
      "account_code",
      "reference_no",
      "period",
    ].some((field) => text[field] && !/^[-–—]+$/.test(text[field]));
    const footerAmounts = ["debit", "credit", "reported_balance"].filter((field) => text[field]);
    const grandTotalInIdentity = [
      "transaction_date",
      "pic_name",
      "department_name",
      "account_code",
      "reference_no",
      "period",
    ].some((field) => /^grand\s+total$/i.test(text[field]));
    const onlyGrandTotalIdentity = [
      "transaction_date",
      "pic_name",
      "department_name",
      "account_code",
      "reference_no",
      "period",
    ].every((field) => !text[field] || /^grand\s+total$/i.test(text[field]));
    const labelledFooter =
      /^(?:total|jumlah|saldo akhir|subtotal|grand total|rekap)\b/.test(footerText) &&
      footerAmounts.length > 0;
    const numericFooter =
      !footerText &&
      footerAmounts.length === 3 &&
      footerAmounts.every((field) => parseAmount(raw[field]) !== null);
    if (
      rows.length &&
      ((footerHasNoIdentity && (labelledFooter || numericFooter)) ||
        (grandTotalInIdentity && onlyGrandTotalIdentity && footerAmounts.length > 0 && !footerText))
    ) {
      footerFound = true;
      footerSummary = {
        debit: text.debit ? parseAmount(raw.debit) : null,
        credit: text.credit ? parseAmount(raw.credit) : null,
        reported_balance: text.reported_balance ? parseAmount(raw.reported_balance) : null,
      };
      break;
    }
    if (
      !text.transaction_date &&
      !text.pic_name &&
      !text.account_code &&
      !text.description &&
      rows.length > 0
    ) {
      skippedBlank++;
      continue;
    }
    const date = parseDate(raw.transaction_date);
    const debit = parseAmount(raw.debit);
    const credit = parseAmount(raw.credit);
    const balance = text.reported_balance ? parseAmount(raw.reported_balance) : null;
    const detectedOpening =
      /saldo awal/i.test(footerText) ||
      (text.account_code === "0" && !text.pic_name && !!text.reported_balance) ||
      (rows.length === 0 && !text.pic_name && !text.description && !!text.reported_balance);
    const opening = adjustments.openingRow ? line === adjustments.openingRow : detectedOpening;
    const skipped = Boolean(adjustments.skippedRows?.includes(line));
    const issues = [];
    if (!date) issues.push("Tanggal tidak valid");
    if (!opening && !text.description) issues.push("Keterangan kosong");
    if (!opening && !text.period) issues.push("Periode kosong");
    if (debit === null || credit === null || (text.reported_balance && balance === null))
      issues.push("Nominal tidak valid (maksimal 2 desimal)");
    if (debit?.startsWith("-") || credit?.startsWith("-"))
      issues.push("Debet/Kredit tidak boleh negatif");
    if (!opening && debit === "0.00" && credit === "0.00")
      issues.push("Debet dan Kredit tidak boleh sama-sama nol");
    if (!opening && debit !== "0.00" && credit !== "0.00")
      issues.push("Debet dan Kredit tidak boleh sama-sama terisi");
    const openingStart = validPeriod ? new Date(Date.UTC(Number(year), Number(month) - 2, 28)).toISOString().slice(0, 10) : "";
    if (date && validPeriod && (date < (opening ? openingStart : start) || date > end))
      issues.push("Tanggal di luar rentang laporan yang dipilih");
    rows.push({
      row_number: line,
      record_type: opening ? "opening_balance" : "transaction",
      transaction_date: date || text.transaction_date,
      pic_name: text.pic_name,
      department_name: text.department_name,
      account_code: text.account_code,
      account_name: text.account_name,
      description: text.description || (opening ? "Saldo Awal" : ""),
      reference_no: text.reference_no,
      debit,
      credit,
      reported_balance: balance,
      period: text.period,
      depo_cabang: text.depo_cabang,
      skipped,
      issues,
    });
  }
  if (worksheet.rowCount > 20000)
    warnings.push("File melebihi batas 20.000 baris; preview dibatasi.");
  if (!footerFound)
    warnings.push(
      "Baris rekap bawah belum dikenali otomatis. Pemeriksaan resmi dilakukan oleh backend.",
    );
  if (skippedBlank) warnings.push(`${skippedBlank} baris kosong dilewati.`);
  if (!validPeriod) warnings.push("Pilih tahun dan bulan laporan.");
  const included = rows.filter((row) => !row.skipped);
  const invalid = included.filter((row) => row.issues.length).length;
  return {
    rows,
    warnings,
    footerSummary,
    counts: {
      total: rows.length,
      transactions: included.filter((row) => row.record_type === "transaction").length,
      opening: included.filter((row) => row.record_type === "opening_balance").length,
      invalid,
    },
    ready: validPeriod && included.length > 0 && invalid === 0 && !missing.length,
  };
}

export function inferReportPeriod(worksheet, headerRow, mapping) {
  const result = inspectRows(worksheet, headerRow, mapping, "", "");
  const counts = new Map();
  for (const row of result.rows) {
    if (row.record_type !== "transaction") continue;
    const date = parseDate(row.transaction_date);
    if (!date) continue;
    const [year, month, day] = date.split("-").map(Number);
    const reportDate = new Date(Date.UTC(year, month - 1 + (day >= 29 ? 1 : 0), 1));
    const key = reportDate.toISOString().slice(0, 7);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (!sorted.length || (sorted[1] && sorted[0][1] === sorted[1][1])) return null;
  const [year, month] = sorted[0][0].split("-").map(Number);
  return { year, month };
}
