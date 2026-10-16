// Money remains an exact decimal string. BigInt is used only to size bars;
// the numbers shown to users come from the original backend decimal strings.
export function chartCents(value) {
  const text = String(value ?? "0");
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(text)) return 0n;

  const negative = text.startsWith("-");
  const [whole, fraction = ""] = (negative ? text.slice(1) : text).split(".");
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  return negative ? -cents : cents;
}

export function chartBarWidth(value, max) {
  const absolute = chartCents(value);
  const amount = absolute < 0n ? -absolute : absolute;
  if (max <= 0n) return 0;
  const width = Number((amount * 10000n) / max) / 100;
  return amount > 0n ? Math.max(0.6, width) : 0;
}

export function chartMax(groups, metric) {
  const fields = metric === "compare" ? ["total_debit", "total_credit"] : [metric];
  let maximum = 0n;
  for (const group of groups) {
    for (const field of fields) {
      const value = chartCents(group[field]);
      const absolute = value < 0n ? -value : value;
      if (absolute > maximum) maximum = absolute;
    }
  }
  return maximum;
}

export function chartMonthLabel(value) {
  if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(value)) return value;

  const [year, month] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}
