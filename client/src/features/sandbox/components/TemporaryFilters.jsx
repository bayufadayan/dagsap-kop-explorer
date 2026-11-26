import "./TemporaryFilters.css";

import FilterSearchSelect from "../../explorer/components/FilterSearchSelect";

export default function TemporaryFilters({ rows, filters, onChange, onReset, section }) {
  const choices = (key) =>
    [...new Set(rows.map((row) => row[key]).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "id"),
    );
  const years = [
    ...new Set(
      rows
        .map((row) => String(row.transaction_date || "").slice(0, 4))
        .filter((value) => /^\d{4}$/.test(value)),
    ),
  ].sort();
  const months = [
    ...new Set(
      rows
        .map((row) => String(row.transaction_date || "").slice(5, 7))
        .filter((value) => /^\d{2}$/.test(value)),
    ),
  ].sort();
  const monthNames = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];
  const fields =
    section === "period"
      ? [
          {
            key: "year",
            label: "Tahun",
            empty: "Semua tahun",
            options: years.map((value) => [value, value]),
          },
          {
            key: "month",
            label: "Bulan",
            empty: "Semua bulan",
            options: months.map((value) => [value, monthNames[Number(value) - 1]]),
          },
          {
            key: "period",
            label: "Periode",
            empty: "Semua periode",
            options: choices("period").map((value) => [value, value]),
          },
        ]
      : [
          {
            key: "department",
            label: "Divisi",
            empty: "Semua divisi",
            options: choices("department_name").map((value) => [value, value]),
          },
          {
            key: "account",
            label: "No Akun",
            empty: "Semua akun",
            options: choices("account_code").map((value) => [value, value]),
          },
          {
            key: "pic",
            label: "PIC",
            empty: "Semua PIC",
            options: choices("pic_name").map((value) => [value, value]),
          },
          {
            key: "record_type",
            label: "Jenis record",
            empty: "Semua jenis",
            options: [
              ["transaction", "Transaksi"],
              ["opening_balance", "Saldo awal"],
            ],
          },
          {
            key: "validity",
            label: "Status",
            empty: "Semua status",
            options: [
              ["valid", "Valid format"],
              ["invalid", "Bermasalah"],
            ],
          },
          {
            key: "sort",
            label: "Urutan",
            options: [
              ["row", "Urutan asli Excel"],
              ["date_asc", "Tanggal terlama"],
              ["date_desc", "Tanggal terbaru"],
              ["debit_desc", "Debet terbesar"],
              ["credit_desc", "Kredit terbesar"],
            ],
          },
        ];
  return (
    <div className="temporary-filter-form">
      <div className="temporary-filter-grid">
        {fields.map((field) => (
          <FilterSearchSelect
            key={field.key}
            label={field.label}
            value={filters[field.key]}
            empty={field.empty}
            options={field.options}
            onChange={(value) => onChange(field.key, value)}
          />
        ))}
        {section === "period" && (
          <>
            <label>
              Tanggal dari
              <input
                type="date"
                value={filters.date_from || ""}
                onChange={(event) => onChange("date_from", event.target.value)}
              />
            </label>
            <label>
              Tanggal sampai
              <input
                type="date"
                min={filters.date_from || undefined}
                value={filters.date_to || ""}
                onChange={(event) => onChange("date_to", event.target.value)}
              />
            </label>
          </>
        )}
      </div>
      <button type="button" className="btn btn-outline-secondary" onClick={onReset}>
        Reset semua filter
      </button>
    </div>
  );
}
