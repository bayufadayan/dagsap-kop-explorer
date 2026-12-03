import assert from "node:assert/strict";
import test from "node:test";

import ExcelJS from "exceljs";

import { downloadTemplateExcel } from "../src/features/export/helper/downloadTemplateExcel.js";
import { IMPORT_FIELDS } from "../src/features/imports/helper/excelInspector.js";

test("template Excel menyediakan semua kolom import sesuai urutan tabel", async (t) => {
  let downloadedBlob;
  let clicked = false;
  t.mock.method(URL, "createObjectURL", (blob) => {
    downloadedBlob = blob;
    return "blob:template";
  });
  t.mock.method(URL, "revokeObjectURL", () => {});
  t.mock.method(globalThis, "setTimeout", () => 0);
  globalThis.document = {
    createElement: () => ({ click() { clicked = true; } }),
  };
  t.after(() => { delete globalThis.document; });

  await downloadTemplateExcel();
  assert.equal(clicked, true);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await downloadedBlob.arrayBuffer());
  const headers = workbook.getWorksheet("KOP").getRow(1).values.slice(1);
  assert.deepEqual(headers, [
    "Tanggal", "Departemen", "PIC", "Divisi", "No Akun", "Nama Akun", "Keterangan",
    "Reference No.", "Debet", "Kredit", "Saldo", "Periode",
  ]);
  assert.deepEqual([...headers].sort(), IMPORT_FIELDS.map(({ label }) => label).sort());
});
