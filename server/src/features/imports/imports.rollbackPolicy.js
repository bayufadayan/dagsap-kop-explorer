// Pure rollback classification: never infer that an edited transaction is safe to undo.
export function assessTransactionRollback(row, record, revision) {
  if (
    !row.transaction_id ||
    !['insert', 'insert_as_new', 'overwrite'].includes(row.decision)
  )
    return { state: 'not_applicable' };
  if (row.rollback_state === 'reverted') return { state: 'reverted' };
  if (!revision || !record)
    return { state: 'blocked', reason: 'Audit import atau transaksi asal tidak ditemukan' };
  if (
    record.version !== revision.version ||
    record.current_fingerprint !== revision.new_fingerprint ||
    record.deleted_at
  ) {
    return {
      state: 'blocked',
      reason: 'Transaksi telah berubah, dihapus, atau diproses setelah import',
    };
  }
  if (row.decision === 'overwrite') {
    if (revision.action !== 'overwrite' || !revision.before_data)
      return { state: 'blocked', reason: 'Snapshot sebelum overwrite tidak lengkap' };
    if (
      revision.before_data.report_id !== record.report_id ||
      revision.before_data.id !== record.id
    )
      return { state: 'blocked', reason: 'Identitas laporan berbeda' };
    return { state: 'safe', operation: 'restore_previous' };
  }
  if (revision.action !== 'create' || record.origin_import_batch_id !== row.import_batch_id)
    return { state: 'blocked', reason: 'Transaksi bukan hasil pembuatan batch ini' };
  return { state: 'safe', operation: 'soft_delete' };
}
