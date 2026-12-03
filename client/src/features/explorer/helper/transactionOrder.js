export function getTransactionSort(field, currentSortBy, currentSortOrder, requestedOrder) {
  return {
    sortBy: field,
    sortOrder:
      requestedOrder ?? (currentSortBy === field && currentSortOrder === "asc" ? "desc" : "asc"),
  };
}

export function getTransactionOrderNotice(rows, sortBy, sortOrder, showBalance) {
  const messages = [];
  if (rows.some((row) => row.source_date_order_mismatch === true))
    messages.push("Urutan tanggal dinormalisasi dari susunan baris Excel.");
  if (showBalance && (sortBy !== "transaction_date" || sortOrder !== "asc"))
    messages.push("Sisa Saldo tetap mengikuti urutan tanggal naik.");
  return messages.join(" ");
}
