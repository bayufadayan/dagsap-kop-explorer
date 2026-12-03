export function getResetModes(actor) {
  if (actor?.accessType !== "user") return [];
  return ["period", "origin", "all"].filter(
    (mode) =>
      actor.permissions?.includes(`transactions.reset.${mode}`) &&
      (mode !== "all" || actor.originScope === null),
  );
}

export function canExecuteReset({ preview, scope, confirmation, pending }) {
  if (
    pending ||
    !preview ||
    confirmation !== "RESET" ||
    preview.conflicts.length ||
    Date.parse(preview.expires_at) <= Date.now()
  )
    return false;
  return (
    preview.scope.mode === scope.mode &&
    preview.scope.asal_kop?.trim() === scope.asal_kop?.trim() &&
    preview.scope.year === scope.year &&
    preview.scope.month === scope.month
  );
}

export function formatResetScope(scope) {
  if (scope.mode === "all") return "Seluruh transaksi";
  if (scope.mode === "origin") return scope.asal_kop;
  return `${scope.asal_kop} · ${String(scope.month).padStart(2, "0")}/${scope.year}`;
}

export const RESET_COUNT_LABELS = {
  active_transactions: "Transaksi aktif",
  trashed_transactions: "Transaksi di Trash",
  transaction_revisions: "Revisi transaksi",
  import_batches: "Batch import",
  import_rows: "Baris import",
  draft_batches: "Draft import",
};
