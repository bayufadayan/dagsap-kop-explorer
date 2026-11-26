export const PERIOD_FILTERS = ["year", "month", "period", "date_from", "date_to"];
export const DATA_FILTERS = [
  "department_id",
  "account_id",
  "asal_kop",
  "depo_cabang",
  "record_type",
];
export const TEMPORARY_DATA_FILTERS = ["department", "account", "pic", "record_type", "validity"];

export function clearFilterGroup(filters, keys) {
  return { ...filters, ...Object.fromEntries(keys.map((key) => [key, ""])) };
}

export function validDateRange(dates) {
  return !dates.date_from || !dates.date_to || dates.date_from <= dates.date_to;
}
