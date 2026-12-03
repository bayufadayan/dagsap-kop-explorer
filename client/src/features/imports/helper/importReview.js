export function getDecisionChoices(status, canOverwrite) {
  if (status === "new")
    return [
      ["", "Otomatis: Insert"],
      ["skip", "Lewati"],
    ];
  if (status === "exact_duplicate" || status === "historical_match") {
    return [
      ["", "Otomatis: Lewati"],
      ["insert_as_new", "Insert sebagai baru"],
    ];
  }
  if (status === "invalid") {
    return [
      ["", "Cek ulang setelah master"],
      ["skip", "Lewati baris"],
      ["insert_as_new", "Insert baru (jika cocok)"],
    ];
  }
  if (status === "ambiguous") {
    return [
      ["", "Pilih keputusan"],
      ["skip", "Lewati"],
      ["insert_as_new", "Insert sebagai baru"],
    ];
  }
  return [
    ["", "Otomatis: Pertahankan DB"],
    ["insert_as_new", "Insert sebagai baru"],
    ...(canOverwrite ? [["overwrite", "Overwrite kandidat"]] : []),
  ];
}

export const statusLabels = {
  new: "Baru",
  exact_duplicate: "Duplikat",
  historical_match: "Kecocokan historis",
  period_candidate: "Kandidat revisi periode",
  amount_candidate: "Kandidat revisi nominal",
  ambiguous: "Ambigu",
  invalid: "Invalid",
};

export function buildImportCommitPayload({
  review,
  approved,
  accountUpdates,
  decisions,
  bulkDecisions,
  acknowledged,
  reason,
}) {
  return {
    review_version: review.review_version,
    approved_masters: approved,
    account_updates: accountUpdates,
    row_decisions: Object.entries(decisions)
      .filter(([, value]) => value && value.decision !== "__automatic__")
      .map(([row_id, value]) => ({
        row_id,
        decision: value.decision,
        ...(value.expected_transaction_version && {
          expected_transaction_version: value.expected_transaction_version,
        }),
      })),
    row_decision_resets: Object.entries(decisions)
      .filter(([, value]) => value?.decision === "__automatic__")
      .map(([row_id]) => row_id),
    bulk_row_decisions: Object.entries(bulkDecisions).map(([match_status, decision]) => ({
      match_status,
      decision,
    })),
    acknowledge_unverifiable: acknowledged,
    override_reason: reason.trim() || undefined,
  };
}
