import { columnNumber, parseDate, textValue } from "../../imports/helper/excelInspector.js";

export function inferReportPeriod(worksheet, headerRow, mapping) {
  const dateColumn = columnNumber(mapping.transaction_date);
  const accountColumn = columnNumber(mapping.account_code);
  const descriptionColumn = columnNumber(mapping.description);
  if (!dateColumn) return null;

  // Ignore the previous month's opening balance when inferring a report month.
  for (let line = headerRow + 1; line <= Math.min(worksheet.rowCount, headerRow + 150); line++) {
    const row = worksheet.getRow(line);
    const date = parseDate(row.getCell(dateColumn).value);
    if (!date) continue;
    const code = accountColumn ? textValue(row.getCell(accountColumn).value) : "";
    const description = descriptionColumn ? textValue(row.getCell(descriptionColumn).value) : "";
    if (code === "0" || /saldo awal/i.test(description)) continue;
    return { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) };
  }
  return null;
}

export function formatTemporaryMoney(amount) {
  const digits = (amount || "0.00").replace(/^-/, "").split(".");
  const whole = digits[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${amount?.startsWith("-") ? "-" : ""}Rp${whole},${(digits[1] || "00").padEnd(2, "0")}`;
}

export function moneyToCents(amount) {
  if (typeof amount !== "string" || !/^-?\d+\.\d{2}$/.test(amount)) return 0n;
  const negative = amount.startsWith("-");
  const [whole, fraction] = (negative ? amount.slice(1) : amount).split(".");
  const cents = BigInt(whole) * 100n + BigInt(fraction);
  return negative ? -cents : cents;
}

export function centsToMoney(value) {
  const sign = value < 0n ? "-" : "";
  const abs = value < 0n ? -value : value;
  return `${sign}${abs / 100n}.${String(abs % 100n).padStart(2, "0")}`;
}

export function exploreTemporaryRows(rows, filters = {}, page = 1, limit = 25) {
  const openingRows = rows.filter((row) => row.record_type === "opening_balance");
  const sourceTransactions = rows.filter((row) => row.record_type === "transaction");
  const openingBalance = openingRows.length === 1 ? openingRows[0].reported_balance || null : null;
  const validSourceTransactions = sourceTransactions.filter((row) => !row.issues.length);
  const calculatedEndingBalance =
    openingBalance == null
      ? null
      : centsToMoney(
          moneyToCents(openingBalance) +
            validSourceTransactions.reduce(
              (sum, row) => sum + moneyToCents(row.debit) - moneyToCents(row.credit),
              0n,
            ),
        );
  const lastTransaction = sourceTransactions.at(-1);
  const balanceSummary = {
    opening_balance: openingBalance,
    calculated_ending_balance: calculatedEndingBalance,
    ending_balance:
      lastTransaction && !lastTransaction.issues.length
        ? lastTransaction.reported_balance || null
        : null,
    ending_label: "Saldo akhir Excel",
  };
  const query = String(filters.q || "")
    .trim()
    .toLocaleLowerCase("id-ID");
  const visible = rows.filter((row) => {
    if (filters.date_from || filters.date_to) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(row.transaction_date || "")) return false;
      if (filters.date_from && row.transaction_date < filters.date_from) return false;
      if (filters.date_to && row.transaction_date > filters.date_to) return false;
    }
    const localDimensions = {
      date: row.transaction_date,
      month: String(row.transaction_date || "").slice(0, 7),
      period: row.period,
      department: row.department_name,
      account: row.account_code,
    };
    if (
      Object.entries(localDimensions).some(
        ([dimension, value]) =>
          Object.hasOwn(filters, `local_${dimension}`) &&
          filters[`local_${dimension}`] !== (value || ""),
      )
    )
      return false;
    if (filters.year && String(row.transaction_date || "").slice(0, 4) !== filters.year)
      return false;
    if (filters.month && String(row.transaction_date || "").slice(5, 7) !== filters.month)
      return false;
    if (filters.record_type && row.record_type !== filters.record_type) return false;
    if (filters.period && row.period !== filters.period) return false;
    if (filters.department && row.department_name !== filters.department) return false;
    if (filters.pic && row.pic_name !== filters.pic) return false;
    if (filters.account && row.account_code !== filters.account) return false;
    if (filters.validity === "invalid" && !row.issues.length) return false;
    if (filters.validity === "valid" && row.issues.length) return false;
    return (
      !query ||
      [
        row.transaction_date,
        row.pic_name,
        row.department_name,
        row.account_code,
        row.account_name,
        row.description,
        row.reference_no,
        row.period,
        row.depo_cabang,
      ].some((value) =>
        String(value || "")
          .toLocaleLowerCase("id-ID")
          .includes(query),
      )
    );
  });

  const order = filters.sort === "date_asc" ? 1 : filters.sort === "date_desc" ? -1 : 0;
  visible.sort((a, b) => {
    if (filters.sort === "debit_desc" || filters.sort === "credit_desc") {
      const key = filters.sort === "debit_desc" ? "debit" : "credit";
      const amountA = moneyToCents(a[key]);
      const amountB = moneyToCents(b[key]);
      return amountA === amountB ? a.row_number - b.row_number : amountA > amountB ? -1 : 1;
    }
    return order
      ? String(a.transaction_date || "").localeCompare(String(b.transaction_date || "")) * order ||
          a.row_number - b.row_number
      : a.row_number - b.row_number;
  });

  const validTransactions = visible.filter(
    (row) => !row.issues.length && row.record_type === "transaction",
  );
  const debit = validTransactions.reduce((sum, row) => sum + moneyToCents(row.debit), 0n);
  const credit = validTransactions.reduce((sum, row) => sum + moneyToCents(row.credit), 0n);
  const totalPages = Math.max(1, Math.ceil(visible.length / limit));
  const currentPage = Math.min(Math.max(Number(page) || 1, 1), totalPages);

  return {
    filteredRows: visible,
    rows: visible.slice((currentPage - 1) * limit, currentPage * limit),
    balanceSummary,
    page: currentPage,
    pages: totalPages,
    total: visible.length,
    summary: {
      transactions: validTransactions.length,
      opening: visible.filter((row) => row.record_type === "opening_balance").length,
      invalid: visible.filter((row) => row.issues.length).length,
      debit: centsToMoney(debit),
      credit: centsToMoney(credit),
      net: centsToMoney(debit - credit),
    },
  };
}
