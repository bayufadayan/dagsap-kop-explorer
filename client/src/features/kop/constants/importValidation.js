export const KOP_IMPORT_COLUMNS = [
  ["tanggal", "Tanggal"],
  ["pic", "PIC"],
  ["departement", "Departemen"],
  ["no_akun", "No. Akun"],
  ["nama_akun", "Nama Akun"],
  ["keterangan", "Keterangan"],
  ["reference_no", "Reference No."],
  ["debet", "Debet"],
  ["kredit", "Kredit"],
  ["saldo", "Saldo"],
  ["periode", "Periode"],
];

export const DECISION_CLASSIFICATIONS = [
  "duplicate",
  "revision_candidate",
  "ambiguous_candidate",
];

export const CLASSIFICATION_LABELS = {
  ambiguous_candidate: "Ambigu",
  duplicate: "Duplikat",
  new: "Data Baru",
  revision_candidate: "Kandidat Revisi",
};

export const RESOLUTION_OPTIONS = {
  ambiguous_candidate: [
    ["make_revision", "Jadikan revisi"],
    ["create_new", "Buat data baru"],
    ["skip", "Lewati"],
  ],
  duplicate: [
    ["ignore", "Abaikan duplikat"],
    ["replace", "Ganti data lama"],
    ["create_new", "Tetap buat baru"],
    ["skip", "Lewati"],
  ],
  revision_candidate: [
    ["apply_revision", "Terapkan revisi"],
    ["create_new", "Buat data baru"],
  ],
};
