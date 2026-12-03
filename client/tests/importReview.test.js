import assert from "node:assert/strict";
import test from "node:test";

import {
  buildImportCommitPayload,
  getDecisionChoices,
} from "../src/features/imports/helper/importReview.js";

test("payload includes cross-page overrides, bulk choices, resets, masters and verification notes", () => {
  const state = {
    review: { review_version: 4 },
    approved: { accounts: ["1000"], departments: [], pics: [], branches: [] },
    accountUpdates: [],
    decisions: {
      "page-one": { decision: "skip" },
      "page-three": { decision: "overwrite", expected_transaction_version: 7 },
      reset: { decision: "__automatic__" },
    },
    bulkDecisions: { amount_candidate: "overwrite" },
    acknowledged: true,
    reason: " Checked ",
  };
  const payload = buildImportCommitPayload(state);
  assert.deepEqual(payload.row_decisions, [
    { row_id: "page-one", decision: "skip" },
    { row_id: "page-three", decision: "overwrite", expected_transaction_version: 7 },
  ]);
  assert.deepEqual(payload.row_decision_resets, ["reset"]);
  assert.deepEqual(payload.bulk_row_decisions, [
    { match_status: "amount_candidate", decision: "overwrite" },
  ]);
  assert.deepEqual(payload.approved_masters.accounts, ["1000"]);
  assert.equal(payload.override_reason, "Checked");
  assert.equal(payload.acknowledge_unverifiable, true);
  assert.equal(payload.review_version, 4);
});

test("overwrite choices require permission and a usable reviewed comparison", () => {
  assert.ok(
    getDecisionChoices("amount_candidate", true).some(([choice]) => choice === "overwrite"),
  );
  assert.ok(
    !getDecisionChoices("amount_candidate", false).some(([choice]) => choice === "overwrite"),
  );
  for (const status of ["new", "exact_duplicate", "ambiguous", "invalid"])
    assert.ok(!getDecisionChoices(status, true).some(([choice]) => choice === "overwrite"));
});
