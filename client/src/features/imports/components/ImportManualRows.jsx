import "./ImportManualRows.css";

import { Plus, Trash2 } from "lucide-react";

import {
  formatMoneyInput,
  getMoneyInputCaretPosition,
  parseMoneyInput,
} from "../../explorer/helper/explorerFormat";

const FIELDS = [
  ["transaction_date", "Tanggal", "date"],
  ["pic_name", "PIC"],
  ["department_name", "Departemen"],
  ["account_code", "Kode akun"],
  ["account_name", "Nama akun"],
  ["description", "Keterangan"],
  ["reference_no", "Referensi"],
  ["debit", "Debet", "decimal"],
  ["credit", "Kredit", "decimal"],
  ["reported_balance", "Saldo Excel", "decimal"],
  ["period", "Periode"],
  ["depo_cabang", "Depo/Cabang"],
];

function blankRow() {
  return {
    key: `${Date.now()}-${Math.random()}`,
    transaction_date: "",
    pic_name: "",
    department_name: "",
    account_code: "",
    account_name: "",
    description: "",
    reference_no: "",
    debit: "",
    credit: "",
    reported_balance: "",
    period: "",
    depo_cabang: "",
  };
}

export default function ImportManualRows({ rows, onChange, onServerDraftChange, disabled }) {
  function updateRow(key, field, value) {
    onServerDraftChange();
    onChange(rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
  }

  function updateField(key, field, type, event) {
    if (type !== "decimal") {
      updateRow(key, field, event.target.value);
      return;
    }

    const input = event.target;
    const rawValue = input.value;
    const value = parseMoneyInput(rawValue);
    const formattedValue = formatMoneyInput(value);
    const caretPosition = getMoneyInputCaretPosition(
      rawValue,
      input.selectionStart,
      formattedValue,
    );
    updateRow(key, field, value);
    window.requestAnimationFrame(() => input.setSelectionRange(caretPosition, caretPosition));
  }

  return (
    <section className="kop-import-manual" aria-labelledby="kop-import-manual-heading">
      <div className="kop-import-map-header">
        <div>
          <h3 id="kop-import-manual-heading">Baris tambahan manual</h3>
          <span>Belum disimpan. Baris ini ikut validasi server dan review batch.</span>
        </div>
        <button
          type="button"
          className="btn btn-outline-success btn-sm"
          disabled={disabled || rows.length >= 200}
          onClick={() => {
            onServerDraftChange();
            onChange([...rows, blankRow()]);
          }}
        >
          <Plus size={15} /> Tambah baris manual
        </button>
      </div>
      {rows.length > 0 && (
        <div className="kop-import-manual-scroll">
          <table className="kop-import-manual-table">
            <thead>
              <tr>
                <th scope="col">Baris</th>
                {FIELDS.map(([, label]) => (
                  <th scope="col" key={label}>
                    {label}
                  </th>
                ))}
                <th scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.key}>
                  <th scope="row">Manual {index + 1}</th>
                  {FIELDS.map(([field, label, type]) => (
                    <td key={field}>
                      <input
                        type={type === "date" ? "date" : "text"}
                        inputMode={type === "decimal" ? "decimal" : undefined}
                        value={type === "decimal" ? formatMoneyInput(row[field]) : row[field]}
                        disabled={disabled}
                        maxLength={
                          field === "department_name"
                            ? 150
                            : field === "account_code"
                              ? 40
                              : field === "account_name"
                                ? 180
                                : field === "description"
                                  ? 10000
                                  : field === "reference_no"
                                    ? 120
                                    : field === "period"
                                      ? 20
                                      : field === "depo_cabang"
                                        ? 150
                                        : undefined
                        }
                        aria-label={`Baris manual ${index + 1}: ${label}`}
                        onChange={(event) => updateField(row.key, field, type, event)}
                      />
                    </td>
                  ))}
                  <td>
                    <button
                      type="button"
                      className="kop-import-manual-remove"
                      aria-label={`Hapus baris manual ${index + 1}`}
                      disabled={disabled}
                      onClick={() => {
                        onServerDraftChange();
                        onChange(rows.filter((item) => item.key !== row.key));
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
