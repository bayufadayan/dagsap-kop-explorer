export function insertionPayload(context) {
  const { above_id, below_id, above_version, below_version } = context.gap;
  return { above_id, below_id, above_version, below_version, view: context.view };
}

export function insertionRowDefaults(context) {
  return context ? { transaction_date: context.gap.default_date, asal_kop: context.origin } : {};
}

export function isInsertionConflict(error) {
  return error.response?.data?.error?.code === 'INSERTION_POSITION_CHANGED';
}

export function allowsNativeTab(event) {
  return event.key === 'Tab' && event.target?.tagName === 'BUTTON';
}
