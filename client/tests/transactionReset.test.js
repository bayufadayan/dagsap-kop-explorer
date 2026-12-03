import assert from "node:assert/strict";
import test from "node:test";

test("reset modes follow independent permissions and require an unrestricted scope for all", async () => {
  const { getResetModes } = await import("../src/features/explorer/helper/resetState.js");
  const actor = {
    accessType: "user",
    originScope: null,
    permissions: ["transactions.reset.period"],
  };
  assert.deepEqual(getResetModes(actor), ["period"]);
  assert.deepEqual(getResetModes({ ...actor, permissions: ["transactions.reset.all"] }), ["all"]);
  assert.deepEqual(
    getResetModes({ ...actor, originScope: ["A"], permissions: ["transactions.reset.all"] }),
    [],
  );
  assert.deepEqual(getResetModes({ ...actor, accessType: "share" }), []);
});

test("execution needs a matching unexpired preview, exact confirmation and no pending request", async () => {
  const { canExecuteReset } = await import("../src/features/explorer/helper/resetState.js");
  const scope = { mode: "period", asal_kop: "A", year: 2026, month: 4 };
  const valid = {
    preview: { scope, conflicts: [], expires_at: "2100-01-01T00:00:00Z" },
    scope,
    confirmation: "RESET",
    pending: false,
  };
  assert.equal(canExecuteReset(valid), true);
  assert.equal(canExecuteReset({ ...valid, scope: { ...scope, asal_kop: " A " } }), true);
  assert.equal(canExecuteReset({ ...valid, scope: { ...scope, month: 5 } }), false);
  assert.equal(canExecuteReset({ ...valid, confirmation: "reset" }), false);
  assert.equal(canExecuteReset({ ...valid, pending: true }), false);
  assert.equal(
    canExecuteReset({ ...valid, preview: { ...valid.preview, conflicts: ["busy"] } }),
    false,
  );
  assert.equal(
    canExecuteReset({
      ...valid,
      preview: { ...valid.preview, expires_at: "2000-01-01T00:00:00Z" },
    }),
    false,
  );
});
