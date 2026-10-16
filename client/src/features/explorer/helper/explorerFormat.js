export function formatMoney(value) {
  if (value === null || value === undefined) return "—";
  const text = String(value);
  const match = text.match(/^(-?)(\d+)(?:\.(\d+))?$/);
  if (!match) return text;
  const number = match[2].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const cents = (match[3] || "00").padEnd(2, "0").slice(0, 2);
  return `${match[1] ? "−" : ""}Rp${number}${cents === "00" ? "" : `,${cents}`}`;
}

export function formatDate(value) {
  if (!value) return "—";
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
