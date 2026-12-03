export function formatMoney(value) {
  if (value === null || value === undefined) return "-";
  const text = String(value);
  const match = text.match(/^(-?)(\d+)(?:\.(\d+))?$/);
  if (!match) return text;
  const number = match[2].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const cents = (match[3] || "00").padEnd(2, "0").slice(0, 2);
  return `${match[1] ? "−" : ""}Rp${number}${cents === "00" ? "" : `,${cents}`}`;
}

export function formatRunningBalance({ running_balance, running_balance_status }) {
  if (running_balance != null) return { text: formatMoney(running_balance), reason: null };

  const reasons = {
    missing_opening: "Saldo awal belum diisi",
    multiple_openings: "Saldo awal lebih dari satu",
    partial_scope: "Akses transaksi terbatas",
    unknown_origin: "Asal KOP belum diisi",
  };
  return {
    text: "—",
    reason: reasons[running_balance_status] ?? "Saldo hitung belum tersedia",
  };
}

export function parseMoneyInput(value) {
  const source = String(value ?? "").replace(/[^\d.,-]/g, "");
  const negative = source.startsWith("-");
  const text = source.replace(/-/g, "");
  const commaIndex = text.lastIndexOf(",");
  const integerText = commaIndex >= 0 ? text.slice(0, commaIndex) : text;
  let integer = integerText.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  let fraction = commaIndex >= 0 ? text.slice(commaIndex + 1).replace(/\D/g, "") : "";
  if (commaIndex >= 0 && !integer) integer = "0";
  if (fraction.length > 2 && /^0*$/.test(fraction.slice(2))) fraction = fraction.slice(0, 2);
  else if (fraction.length === 3) fraction = `${fraction}0`;
  return `${negative ? "-" : ""}${integer}${commaIndex >= 0 ? `.${fraction}` : ""}`;
}

export function formatMoneyInput(value) {
  const source = String(value ?? "").replace(/[^\d.-]/g, "");
  const negative = source.startsWith("-");
  const text = source.replace(/-/g, "");
  const decimalIndex = text.indexOf(".");
  const hasDecimal = decimalIndex >= 0;
  const integerText = hasDecimal ? text.slice(0, decimalIndex) : text;
  const fraction = hasDecimal ? text.slice(decimalIndex + 1).replace(/\D/g, "") : "";
  const integer = integerText.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  const groupedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}${groupedInteger}${hasDecimal ? `,${fraction}` : ""}`;
}

export function formatMoneyFilterInput(value) {
  const source = String(value ?? "").replace(/[^\d,.-]/g, "");
  const negative = source.startsWith("-");
  const parts = source.replace(/-/g, "").split(",");
  const integer = parts[0].replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const fraction = parts.length > 1 ? `,${parts.slice(1).join("").replace(/\D/g, "")}` : "";
  return `${negative ? "-" : ""}${integer}${fraction}`;
}

export function normalizeMoneyFilterInput(value) {
  if (!/^-?\d{1,3}(?:\.\d{3})*(?:,\d*)?$/.test(value)) return value;
  return value.replace(/\./g, "").replace(",", ".");
}

export function getMoneyInputCaretPosition(value, selectionStart, formattedValue) {
  if (selectionStart === null || selectionStart === undefined) return formattedValue.length;
  const text = String(value);
  const commaIndex = text.lastIndexOf(",");
  if (commaIndex >= 0 && selectionStart > commaIndex) {
    const fractionDigits = text.slice(commaIndex + 1, selectionStart).replace(/\D/g, "").length;
    const formattedCommaIndex = formattedValue.lastIndexOf(",");
    if (formattedCommaIndex >= 0) {
      return Math.min(formattedValue.length, formattedCommaIndex + 1 + fractionDigits);
    }
  }

  const digitCount = text.slice(0, selectionStart).replace(/\D/g, "").length;
  if (digitCount === 0) return text.slice(0, selectionStart).startsWith("-") ? 1 : 0;

  let seenDigits = 0;
  for (let index = 0; index < formattedValue.length; index++) {
    if (/\d/.test(formattedValue[index])) seenDigits++;
    if (seenDigits === digitCount) return index + 1;
  }
  return formattedValue.length;
}

export function formatDate(value) {
  if (!value) return "-";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatMonth(month) {
  return new Intl.DateTimeFormat("id-ID", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2020, month - 1, 1)),
  );
}

export function formatReport(month, year) {
  const date = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function getApiErrorMessage(error, fallback = "Terjadi kesalahan saat memuat data.") {
  return error?.response?.data?.error?.message || fallback;
}
