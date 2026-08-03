import { kopDummyData } from "./kopDummyData";

export const IMPORT_FILE_METADATA = {
  fileName: "KOP GW Periode II Apr 2026.xlsx",
  sheet: "KOP",
  headerRow: 4,
  totalRecords: 128,
};

export const IMPORT_PREVIEW_ROWS = kopDummyData.slice(0, 8);

export const IMPORT_VALIDATION_PROBLEMS = [
  {
    id: 18,
    field: "date",
    invalidValue: "31/04/2026",
    message: "Tanggal tidak valid",
    suggestion: "Gunakan format tanggal yang valid.",
  },
  {
    id: 24,
    field: "accountNumber",
    invalidValue: "",
    message: "No. Akun wajib diisi",
    suggestion: "Isi nomor akun sesuai master akun.",
  },
  {
    id: 39,
    field: "credit",
    invalidValue: "dua ratus",
    message: "Kredit harus berupa angka",
    suggestion: "Gunakan angka tanpa satuan mata uang.",
  },
  {
    id: 57,
    field: "debit",
    invalidValue: "",
    message: "Debet atau kredit wajib diisi",
    suggestion: "Isi minimal salah satu nilai transaksi.",
  },
  {
    id: 76,
    field: "balance",
    invalidValue: "20 juta",
    message: "Saldo harus berupa angka",
    suggestion: "Gunakan angka tanpa teks tambahan.",
  },
  {
    id: 91,
    field: "period",
    invalidValue: "",
    message: "Periode wajib diisi",
    suggestion: "Pilih periode laporan.",
  },
  {
    id: 113,
    field: "pic",
    invalidValue: "",
    message: "PIC wajib diisi",
    suggestion: "Isi nama penanggung jawab.",
  },
];

const classificationTypes = [
  ["revision", "Kandidat Revisi", "Kredit: Rp200.000 → Rp232.000"],
  ["revision", "Kandidat Revisi", "Saldo: Rp21.170.231 → Rp21.185.231"],
  ["ambiguous", "Ambigu", "2 record lama memiliki Revision Key yang sama"],
  ["revision", "Kandidat Revisi", "Keterangan diperbarui dari record lama"],
];

export const IMPORT_CLASSIFICATION_ROWS = IMPORT_PREVIEW_ROWS.slice(0, 4).map(
  (row, index) => ({
    ...row,
    classification: classificationTypes[index][0],
    classificationLabel: classificationTypes[index][1],
    changeSummary: classificationTypes[index][2],
  }),
);

export const IMPORT_FINAL_ROWS = IMPORT_PREVIEW_ROWS.map((row, index) => ({
  ...row,
  finalAction:
    index === 2 || index === 5 || index === 7 ? "revision" : "new",
}));
