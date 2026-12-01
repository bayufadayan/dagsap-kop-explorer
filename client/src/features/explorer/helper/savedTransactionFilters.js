import { serializePeriodFilters } from "../../home/helper/originPeriod.js";

export async function findHiddenFilters(filters, columnFilters, matches) {
  const nextFilters = { ...filters };
  const nextColumns = { ...columnFilters };
  const removed = [];
  for (const [key, value] of Object.entries(filters)) {
    if ((Array.isArray(value) ? value.length > 0 : Boolean(value)) && !(await matches(serializePeriodFilters({ [key]: value })))) {
      nextFilters[key] = Array.isArray(value) ? [] : "";
      removed.push(key);
    }
  }
  for (const [key, value] of Object.entries(columnFilters)) {
    if (!(await matches({ column_filters: JSON.stringify({ [key]: value }) }))) {
      delete nextColumns[key];
      removed.push(`kolom ${key}`);
    }
  }
  return { filters: nextFilters, columns: nextColumns, removed };
}
