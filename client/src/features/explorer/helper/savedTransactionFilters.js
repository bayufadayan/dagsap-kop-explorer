export async function findHiddenFilters(filters, columnFilters, matches) {
  const nextFilters = { ...filters };
  const nextColumns = { ...columnFilters };
  const removed = [];
  for (const [key, value] of Object.entries(filters)) {
    if (value && !(await matches({ [key]: value }))) {
      nextFilters[key] = "";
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
