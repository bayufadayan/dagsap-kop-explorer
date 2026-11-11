import { useState } from "react";

const fields = [
  ["transaction_date", "Tanggal (YYYY-MM-DD)"],
  ["period", "Periode"],
  ["pic_name", "PIC"],
  ["department_name", "Departemen"],
  ["account_code", "No. akun"],
  ["account_name", "Nama akun"],
  ["description", "Keterangan"],
  ["reference_no", "Referensi"],
  ["debit", "Debet"],
  ["credit", "Kredit"],
  ["reported_balance", "Saldo"],
];

export default function ImportRowEditor({ row, onSave, onCancel }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(fields.map(([key]) => [key, String(row[key] ?? "")])),
  );
  return (
    <form
      className="kop-import-row-editor"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(values);
      }}
    >
      <strong>Perbaiki baris {row.row_number}</strong>
      <div className="kop-import-editor-fields">
        {fields.map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              className="form-control form-control-sm"
              value={values[key]}
              onChange={(event) => setValues({ ...values, [key]: event.target.value })}
            />
          </label>
        ))}
      </div>
      <p className="small text-secondary">Nominal dapat diisi seperti 60000 atau 60.000,50.</p>
      <div className="d-flex gap-2">
        <button className="btn btn-kop btn-sm" type="submit">
          Terapkan perubahan
        </button>
        <button className="btn btn-outline-secondary btn-sm" type="button" onClick={onCancel}>
          Batal
        </button>
      </div>
    </form>
  );
}
