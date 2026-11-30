import assert from "node:assert/strict";
import test from "node:test";

test("date toggle and column sort use one consistent sorting transition", async () => {
  const { getTransactionSort } =
    await import("../src/features/explorer/helper/transactionOrder.js");
  assert.deepEqual(getTransactionSort("transaction_date", "transaction_date", "asc"), {
    sortBy: "transaction_date",
    sortOrder: "desc",
  });
  assert.deepEqual(getTransactionSort("transaction_date", "transaction_date", "desc"), {
    sortBy: "transaction_date",
    sortOrder: "asc",
  });
  assert.deepEqual(getTransactionSort("transaction_date", "credit", "desc"), {
    sortBy: "transaction_date",
    sortOrder: "asc",
  });
  assert.deepEqual(getTransactionSort("credit", "transaction_date", "asc"), {
    sortBy: "credit",
    sortOrder: "asc",
  });
});

test("date switch applies its selected direction even when another column was sorted", async () => {
  const { getTransactionSort } =
    await import("../src/features/explorer/helper/transactionOrder.js");
  assert.deepEqual(getTransactionSort("transaction_date", "credit", "asc", "desc"), {
    sortBy: "transaction_date",
    sortOrder: "desc",
  });
  assert.deepEqual(getTransactionSort("transaction_date", "credit", "desc", "asc"), {
    sortBy: "transaction_date",
    sortOrder: "asc",
  });
});

test("sorting notices explain balance order and only claim source normalization for verified rows", async () => {
  const { getTransactionOrderNotice } =
    await import("../src/features/explorer/helper/transactionOrder.js");
  const unknown = [{ source_date_order_mismatch: null }];
  const normalized = [{ source_date_order_mismatch: true }];
  assert.equal(getTransactionOrderNotice(unknown, "transaction_date", "asc", true), "");
  assert.match(getTransactionOrderNotice(normalized, "transaction_date", "asc", true), /Excel/);
  assert.match(
    getTransactionOrderNotice(unknown, "credit", "desc", true),
    /Sisa Saldo.*tanggal naik/,
  );
  assert.match(
    getTransactionOrderNotice(unknown, "transaction_date", "desc", true),
    /Sisa Saldo.*tanggal naik/,
  );
  assert.equal(getTransactionOrderNotice(unknown, "credit", "asc", false), "");
  assert.match(getTransactionOrderNotice(normalized, "credit", "desc", true), /Excel.*Sisa Saldo/);
});
