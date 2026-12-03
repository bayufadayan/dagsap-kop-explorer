export function intersectReportMonths(requested = {}, fixed = {}) {
  const getMonths = (filters) => filters.month ? [Number(filters.month)] :
    Array.isArray(filters.months) && filters.months.length ? filters.months.map(Number) : null;
  const incoming = getMonths(requested);
  const restricted = getMonths(fixed);
  if (!incoming) return restricted;
  if (!restricted) return incoming;
  return incoming.filter((month) => restricted.includes(month));
}
