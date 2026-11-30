export const EXPLORER_COLUMNS = [
  { key: "transaction_date", label: "Tanggal" },
  { key: "period", label: "Periode" },
  { key: "pic_name", label: "PIC" },
  { key: "department", label: "Divisi" },
  { key: "account", label: "No. Akun" },
  { key: "description", label: "Keterangan" },
  { key: "reference_no", label: "Reference No." },
  { key: "debit", label: "Debet" },
  { key: "credit", label: "Kredit" },
  { key: "running_balance", label: "Sisa Saldo" },
  { key: "reported_balance", label: "Saldo Excel" },
  { key: "depo_cabang", label: "Departemen" },
  { key: "asal_kop", label: "Asal KOP" },
];

export const DEFAULT_EXPLORER_COLUMN_KEYS = EXPLORER_COLUMNS.map(({ key }) => key).filter(
  (key) => key !== "reported_balance",
);
