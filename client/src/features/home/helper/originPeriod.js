function normalize(period) {
  const value = String(period?.year || "");
  if ((value && (!/^\d{4}$/.test(value) || Number(value) < 1900 || Number(value) > 2200)) ||
      (period?.months != null && (!Array.isArray(period.months) || period.months.some((month) => !Number.isInteger(month) || month < 1 || month > 12)))) {
    return { year: "", months: [] };
  }
  const year = value;
  const months = Array.isArray(period?.months)
    ? [...new Set(period.months.map(Number).filter((value) => Number.isInteger(value) && value >= 1 && value <= 12))].sort((a, b) => a - b)
    : [];
  return { year, months: months.length === 12 ? [] : months };
}

function keyFor(actor, origin) {
  return `kop-origin-period:${encodeURIComponent(actor)}:${encodeURIComponent(origin)}`;
}

export function readOriginPeriod(storage, actor, origin) {
  try {
    return normalize(JSON.parse(storage.getItem(keyFor(actor, origin)) || "null"));
  } catch {
    return normalize(null);
  }
}

export function writeOriginPeriod(storage, actor, origin, period) {
  try {
    storage.setItem(keyFor(actor, origin), JSON.stringify(normalize(period)));
  } catch {
    // Storage can be disabled; the active filter remains usable in memory.
  }
}

export function serializePeriodFilters(filters) {
  const params = Object.fromEntries(Object.entries(filters)
    .filter(([key, value]) => key !== "months" && value !== "" && (!Array.isArray(value) || value.length))
    .map(([key, value]) => [key, Array.isArray(value) ? JSON.stringify(value) : value]));
  if (filters.months?.length) params.months = filters.months.join(",");
  return params;
}
