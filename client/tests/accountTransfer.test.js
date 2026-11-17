import assert from "node:assert/strict";
import test from "node:test";

import * as XLSX from "xlsx";

import { readAccounts } from "../src/features/access/accountTransfer.js";

function fileFor(rows) {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), "Akun");
  const bytes = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
  return { name: "akun.xlsx", arrayBuffer: async () => bytes };
}

const header = ["Nama", "Username", "Password", "Status", "Cakupan Asal KOP", "Hak Akses"];

test("account import skips existing users without requiring exported passwords", async () => {
  const file = fileFor([
    header,
    ["Existing", "ADMIN", "", "aktif", "null", "[]"],
    ["New", "new", "password123", "nonaktif", '["Sentul"]', '["explorer.view"]'],
  ]);
  const result = await readAccounts(file, ["admin"]);
  assert.equal(result.skipped, 1);
  assert.deepEqual(result.accounts[0], {
    display_name: "New",
    username: "new",
    password: "password123",
    is_active: false,
    origin_scope: ["Sentul"],
    permissions: ["explorer.view"],
  });
});

test("account import rejects missing passwords for new users", async () => {
  const file = fileFor([header, ["New", "new", "", "aktif", "null", "[]"]]);
  await assert.rejects(readAccounts(file, []), /Baris 2/);
});
