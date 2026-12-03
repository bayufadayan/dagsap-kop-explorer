export const MULTI_FILTER_KEYS = {
  department_id: 'department_ids', account_id: 'account_ids', asal_kop: 'asal_kops',
  depo_cabang: 'depo_cabangs', record_type: 'record_types',
};

export function selectedValues(filters, key) {
  const multiple = filters[MULTI_FILTER_KEYS[key]];
  return multiple?.length ? multiple : filters[key] ? [filters[key]] : [];
}

export function updateMultiFilter(filters, key, values) {
  return { ...filters, [key]: values.length === 1 ? values[0] : '', [MULTI_FILTER_KEYS[key]]: values.length > 1 ? values : [] };
}
