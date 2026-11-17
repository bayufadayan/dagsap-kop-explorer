import { useState } from "react";

import {
  formatMoneyInput,
  getMoneyInputCaretPosition,
  parseMoneyInput,
} from "../../explorer/helper/explorerFormat";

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
const moneyFields = ["debit", "credit", "reported_balance"];

export default function ImportRowEditor({ row, onSave, onCancel }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(fields.map(([key]) => [key, String(row[key] ?? "")])),
  );
  function updateField(key, event) {
    const input = event.target;
    if (!moneyFields.includes(key)) {
      setValues((previous) => ({ ...previous, [key]: input.value }));
      return;
    }
    const raw = input.value;
    const value = parseMoneyInput(raw);
    const caret = getMoneyInputCaretPosition(raw, input.selectionStart, formatMoneyInput(value));
    setValues((previous) => ({ ...previous, [key]: value }));
    window.requestAnimationFrame(() => input.setSelectionRange(caret, caret));
  }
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
              inputMode={moneyFields.includes(key) ? "decimal" : undefined}
              value={moneyFields.includes(key) ? formatMoneyInput(values[key]) : values[key]}
              onChange={(event) => updateField(key, event)}
            />
          </label>
        ))}
      </div>
      <p className="small text-secondary">
        Nominal memakai titik untuk ribuan dan koma untuk desimal, misalnya 60.000,50.
      </p>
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
