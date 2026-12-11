import "./ExplorerManualEntry.css";

import { Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useAuthStore } from "../../../stores/useAuthStore";
import { parseAmount } from "../../imports/helper/excelInspector";
import {
  formatMoneyInput,
  getApiErrorMessage,
  getMoneyInputCaretPosition,
  parseMoneyInput,
} from "../helper/explorerFormat";
import {
  insertionPayload,
  insertionRowDefaults,
  isInsertionConflict,
} from "../helper/transactionInsertion";
import ExplorerManualEntryReview from "./ExplorerManualEntryReview";
import FilterSearchSelect from "./FilterSearchSelect";
import TransactionMasterSelect from "./TransactionMasterSelect";

const MONTHS = [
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

function blankRow(insertionContext) {
  return {
    key: `${Date.now()}-${Math.random()}`,
    transaction_date: "",
    period: "",
    department_name: "",
    account_code: "",
    account_name: "",
    pic_name: "",
    description: "",
    reference_no: "",
    debit: "0",
    credit: "0",
    reported_balance: "",
    depo_cabang: "",
    asal_kop: "",
    is_kasbon: false,
    kasbon_amount: "",
    ...insertionRowDefaults(insertionContext),
  };
}

const FIELDS = [
  ["transaction_date", "Tanggal", "date"],
  ["period", "Periode", "text"],
  ["department_name", "Divisi", "text"],
  ["pic_name", "PIC", "text"],
  ["account_code", "Kode akun", "text"],
  ["account_name", "Nama akun", "text"],
  ["description", "Keterangan", "text"],
  ["debit", "Debet", "money"],
  ["credit", "Kredit", "money"],
  ["reference_no", "Referensi", "text"],
  ["reported_balance", "Saldo Excel", "money"],
  ["depo_cabang", "Departemen", "text"],
  ["asal_kop", "Asal KOP", "text"],
];
const WRITE_DECISIONS = new Set(["insert", "insert_as_new", "overwrite"]);
const MASTER_FIELDS = {
  asal_kop: "kop-origins",
  department_name: "departments",
  account_code: "accounts",
  account_name: "accounts",
  pic_name: "pic-mappings",
  depo_cabang: "depo-cabang",
};

export default function ExplorerManualEntry({
  defaultYear,
  defaultMonth,
  onSave,
  onValidate,
  onCancel,
  onSaved,
  canManageMasters,
  canOverwrite,
  onManageMasters,
  insertionContext,
  insertionInvalid = false,
}) {
  const user = useAuthStore((state) => state.user);
  const fieldSections = [
    {
      title: "Rincian transaksi",
      className: "explorer-manual-field-section--transaction",
      fields: FIELDS.slice(0, 7),
    },
    {
      title: "Nominal",
      className: "explorer-manual-field-section--amounts",
      fields: FIELDS.slice(7, 9),
    },
    {
      title: "Data pendukung",
      className: "explorer-manual-field-section--support",
      fields: FIELDS.slice(9),
    },
  ];
  const dialogRef = useRef(null);
  const formRef = useRef(null);
  const reviewRef = useRef(null);
  const inputRefs = useRef({});
  const [year, setYear] = useState(defaultYear);
  const [month, setMonth] = useState(defaultMonth);
  const [rows, setRows] = useState([blankRow(insertionContext)]);
  const [review, setReview] = useState(null);
  const [decisions, setDecisions] = useState({});
  const [reasons, setReasons] = useState({});
  const [touchedAmounts, setTouchedAmounts] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [positionLost, setPositionLost] = useState(false);
  if (insertionInvalid && !positionLost) setPositionLost(true);
  const invalidInsertion = insertionInvalid || positionLost;

  useEffect(() => {
    const previousFocus = document.activeElement;
    dialogRef.current?.focus();
    return () => previousFocus?.focus();
  }, []);

  function resetReview() {
    setReview(null);
    setDecisions({});
    setReasons({});
    setError("");
  }

  function focusRowField(rowNumber, field = "debit") {
    const input =
      inputRefs.current[`${rowNumber}:${field}`] || inputRefs.current[`${rowNumber}:debit`];
    input?.focus();
    input?.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
  }

  function updateRow(key, field, value) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
    resetReview();
  }

  function updateField(rowKey, field, type, event) {
    if (type !== "money") {
      updateRow(rowKey, field, event.target.value);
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
    updateRow(rowKey, field, value);
    window.requestAnimationFrame(() => input.setSelectionRange(caretPosition, caretPosition));
  }

  function selectMaster(key, field, item) {
    setRows((current) =>
      current.map((row) => {
        if (row.key !== key) return row;
        if (field === "department_name")
          return {
            ...row,
            department_name: item.name || "",
            department_master_id: item.id || "",
            pic_name: "",
          };
        if (field === "account_code" || field === "account_name") {
          if (item.id)
            return {
              ...row,
              account_code: item.code,
              account_name: item.name,
              account_master_id: item.id,
            };
          const value = item[field === "account_code" ? "code" : "name"] || "";
          return {
            ...row,
            ...(row.account_master_id || !value ? { account_code: "", account_name: "" } : {}),
            [field]: value,
            account_master_id: "",
          };
        }
        return { ...row, [field]: item.name || "" };
      }),
    );
    resetReview();
  }

  function payloadRows() {
    return rows.map((row) => ({
      ...Object.fromEntries(FIELDS.map(([field]) => [field, row.is_kasbon && ["debit", "credit"].includes(field) ? "0" : row.is_kasbon && field === "reference_no" ? "" : row[field]])),
      is_kasbon: row.is_kasbon,
      kasbon_amount: row.kasbon_amount,
    }));
  }

  function requestPayload() {
    return {
      report_year: Number(year),
      report_month: Number(month),
      rows: payloadRows(),
      ...(insertionContext ? { insertion: insertionPayload(insertionContext) } : {}),
    };
  }

  async function validateRows() {
    if (invalidInsertion) return;
    if (!formRef.current?.reportValidity()) return;
    setBusy(true);
    setError("");
    try {
      const result = await onValidate(requestPayload());
      setReview(result);
      setDecisions(
        Object.fromEntries(result.rows.map((row) => [row.row_number, row.default_decision])),
      );
      setReasons({});
      window.requestAnimationFrame(() =>
        reviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    } catch (err) {
      if (insertionContext && isInsertionConflict(err)) setPositionLost(true);
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function saveChoices() {
    if (invalidInsertion) return;
    if (!review) return;
    if (firstInvalidRow) {
      setError(`Baris ${firstInvalidRow.row_number} perlu diperbaiki sebelum disimpan.`);
      focusRowField(firstInvalidRow.row_number, Object.keys(firstInvalidRow.field_errors || {})[0]);
      return;
    }
    if (pendingRow) {
      setError(`Pilih keputusan untuk baris ${pendingRow.row_number}.`);
      reviewRef.current
        ?.querySelector(`[aria-label="Keputusan baris ${pendingRow.row_number}"]`)
        ?.focus();
      return;
    }
    if (!selectedRows.length) {
      setError("Belum ada transaksi yang dipilih untuk disimpan.");
      return;
    }
    if (needsMasterPermission) {
      setError("Pembuatan master baru memerlukan izin Kelola master.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const decisionsToSave = review.rows.map((row) => {
        const decision = decisions[row.row_number] || row.default_decision;
        return {
          row_number: row.row_number,
          decision,
          ...(decision === "overwrite"
            ? {
                expected_transaction_version: row.matched_transaction?.version,
                reason: reasons[row.row_number] || "",
              }
            : {}),
        };
      });
      const result = await onSave({
        ...requestPayload(),
        decisions: decisionsToSave,
        approved_masters: Object.fromEntries(
          Object.entries(selectedMasterProposals).map(([type, items]) => [
            type,
            items.map((item) => item.key),
          ]),
        ),
      });
      onSaved(result);
    } catch (err) {
      const message = getApiErrorMessage(err, "Gagal menyimpan transaksi.");
      if (insertionContext && isInsertionConflict(err)) {
        setPositionLost(true);
        setError(message);
      } else if (err.response?.status === 409) {
        resetReview();
        setError(`${message} Validasi ulang sebelum mencoba lagi.`);
      } else setError(message);
    } finally {
      setBusy(false);
    }
  }

  const reviewedRows = review?.rows || [];
  const getDecision = (row) => decisions[row.row_number] ?? row.default_decision;
  const firstInvalidRow = reviewedRows.find(
    (row) => row.status === "invalid" && getDecision(row) !== "skip",
  );
  const pendingRow = reviewedRows.find((row) => getDecision(row) === "pending");
  const selectedRows = reviewedRows.filter((row) => WRITE_DECISIONS.has(getDecision(row)));
  const requiredMasterKeys = {
    accounts: new Set(),
    departments: new Set(),
    pics: new Set(),
    branches: new Set(),
  };
  for (const row of selectedRows) {
    for (const [type, keys] of Object.entries(row.master_refs || {})) {
      for (const key of keys) requiredMasterKeys[type].add(key);
    }
  }
  const selectedMasterProposals = Object.fromEntries(
    Object.entries(requiredMasterKeys).map(([type, keys]) => [
      type,
      (review?.master_proposals?.[type] || []).filter((item) => keys.has(item.key)),
    ]),
  );
  const needsMasterPermission =
    Object.values(selectedMasterProposals).some((items) => items.length > 0) &&
    !(canManageMasters && review?.can_manage_masters);
  const reviewBlocker = firstInvalidRow
    ? `Baris ${firstInvalidRow.row_number} perlu diperbaiki: ${firstInvalidRow.issues[0]}. Edit kolom yang ditandai, lalu validasi ulang.`
    : pendingRow
      ? `Baris ${pendingRow.row_number} memerlukan keputusan sebelum disimpan.`
      : needsMasterPermission
        ? "Akun ini tidak punya izin untuk membuat master baru."
        : selectedRows.length === 0 && review
          ? "Semua baris dilewati. Pilih transaksi yang akan disimpan atau batalkan."
          : "";

  return createPortal(
    <div className="explorer-manual-overlay">
      <section
        ref={dialogRef}
        className="explorer-manual-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="explorer-manual-title"
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !busy) {
            event.stopPropagation();
            onCancel();
          }
          if (event.key !== "Tab") return;
          const controls = Array.from(
            dialogRef.current.querySelectorAll(
              'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
            ),
          );
          if (!controls.length) {
            event.preventDefault();
            return;
          }
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (
            event.shiftKey &&
            (document.activeElement === first || document.activeElement === dialogRef.current)
          ) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
      >
        <form
          ref={formRef}
          className="explorer-manual-entry"
          onSubmit={(event) => {
            event.preventDefault();
            if (review) saveChoices();
            else validateRows();
          }}
        >
          <div className="explorer-manual-entry-heading">
            <div className="explorer-manual-entry-title">
              <h3 id="explorer-manual-title">
                {insertionContext ? "Sisip transaksi" : "Tambah transaksi manual"}
              </h3>
              {review && <p>Perubahan setelah validasi perlu divalidasi ulang.</p>}
            </div>
            <div className="explorer-manual-entry-controls">
              {insertionContext ? (
                <div className="explorer-manual-period-context">
                  <span>Periode laporan</span>
                  <strong>
                    {MONTHS[Number(month) - 1]} {year}
                  </strong>
                </div>
              ) : (
                <div className="explorer-manual-report">
                  <label>
                    Tahun laporan
                    <input
                      type="number"
                      min="2000"
                      max="2100"
                      required
                      disabled={busy}
                      value={year}
                      onChange={(event) => {
                        setYear(event.target.value);
                        resetReview();
                      }}
                    />
                  </label>
                  <FilterSearchSelect
                    label="Bulan laporan"
                    disabled={busy}
                    value={month}
                    options={MONTHS.map((name, index) => [index + 1, name])}
                    onChange={(value) => {
                      setMonth(Number(value));
                      resetReview();
                    }}
                  />
                </div>
              )}
              <button
                type="button"
                className="explorer-manual-close"
                aria-label="Tutup tambah transaksi"
                disabled={busy}
                onClick={onCancel}
              >
                <X size={20} />
              </button>
            </div>
          </div>
          <div className="explorer-manual-entry-body">
            <div className="explorer-manual-entry-scroll">
              {rows.map((row, index) => {
                const reviewRow = review?.rows[index];
                return (
                  <fieldset
                    key={row.key}
                    className={`explorer-manual-row ${
                      rows.length === 1 ? "explorer-manual-row--single" : ""
                    } ${reviewRow?.status === "invalid" ? "explorer-manual-invalid-row" : ""}`}
                  >
                    <legend className={rows.length === 1 ? "visually-hidden" : undefined}>
                      Transaksi {index + 1}
                    </legend>
                    <div className="explorer-manual-field-sections">
                      <section className="explorer-manual-field-section" aria-label="Jenis transaksi">
                        <h4>Jenis transaksi</h4>
                        <label>
                          <input type="checkbox" checked={row.is_kasbon} disabled={busy} onChange={(event) => {
                            setRows((current) => current.map((item) => item.key === row.key ? { ...item, is_kasbon: event.target.checked } : item));
                            resetReview();
                          }} /> Kasbon
                        </label>
                        {row.is_kasbon && <label className="d-block mt-2">Jumlah kasbon
                          <input className="form-control form-control-sm" type="text" inputMode="decimal" required value={formatMoneyInput(row.kasbon_amount)} onChange={(event) => {
                            setRows((current) => current.map((item) => item.key === row.key ? { ...item, kasbon_amount: parseMoneyInput(event.target.value) } : item));
                            resetReview();
                          }} />
                        </label>}
                      </section>
                      {fieldSections.map((section) => (
                        <section
                          className={`explorer-manual-field-section ${section.className}`}
                          key={section.title}
                          aria-label={section.title}
                        >
                          <h4>{section.title}</h4>
                          <div className="explorer-manual-fields">
                            {section.fields.map(([field, label, type]) => {
                              if (row.is_kasbon && ["debit", "credit", "reference_no"].includes(field)) return null;
                              const fieldId = `explorer-manual-field-${index + 1}-${field}`;
                              const isOptional =
                                field === "pic_name" || field === "reported_balance";
                              const localAmountError =
                                type === "money" &&
                                touchedAmounts[`${row.key}:${field}`] &&
                                parseAmount(row[field]) === null
                                  ? `${label} tidak valid. Gunakan angka maksimal dua desimal.`
                                  : "";
                              const fieldError =
                                reviewRow?.field_errors?.[field] || localAmountError;
                              return (
                                <div
                                  className={`explorer-manual-field explorer-manual-field--${field}`}
                                  key={field}
                                >
                                  <label htmlFor={`${fieldId}-input`}>
                                    {label}
                                    {isOptional && (
                                      <span className="explorer-manual-optional">Opsional</span>
                                    )}
                                  </label>
                                  {MASTER_FIELDS[field] &&
                                  !(
                                    field === "account_name" &&
                                    row.account_code &&
                                    !row.account_master_id
                                  ) ? (
                                    <TransactionMasterSelect
                                      key={field === "pic_name" ? row.department_name : field}
                                      id={`${fieldId}-input`}
                                      type={MASTER_FIELDS[field]}
                                      value={row[field]}
                                      valueField={field === "account_code" ? "code" : "name"}
                                      label={isOptional ? `${label}, opsional` : label}
                                      disabled={
                                        busy || (field === "asal_kop" && Boolean(insertionContext))
                                      }
                                      canCreate={
                                        field !== "asal_kop" &&
                                        canManageMasters &&
                                        user?.scopeType !== "report"
                                      }
                                      departmentId={row.department_master_id}
                                      departmentName={row.department_name}
                                      invalid={Boolean(fieldError)}
                                      describedBy={fieldError ? fieldId : undefined}
                                      inputRef={(element) => {
                                        const key = `${index + 1}:${field}`;
                                        if (element) inputRefs.current[key] = element;
                                        else delete inputRefs.current[key];
                                      }}
                                      onSelect={(item) => selectMaster(row.key, field, item)}
                                    />
                                  ) : (
                                    <input
                                      id={`${fieldId}-input`}
                                      ref={(element) => {
                                        const key = `${index + 1}:${field}`;
                                        if (element) inputRefs.current[key] = element;
                                        else delete inputRefs.current[key];
                                      }}
                                      type={type === "date" ? "date" : "text"}
                                      min={
                                        field === "transaction_date"
                                          ? insertionContext?.gap.min_date
                                          : undefined
                                      }
                                      max={
                                        field === "transaction_date"
                                          ? insertionContext?.gap.max_date
                                          : undefined
                                      }
                                      inputMode={type === "money" ? "decimal" : undefined}
                                      maxLength={
                                        field === "period"
                                          ? 20
                                          : field === "department_name"
                                            ? 150
                                            : field === "account_code"
                                              ? 40
                                              : field === "account_name"
                                                ? 180
                                                : field === "pic_name"
                                                  ? 150
                                                  : field === "reference_no"
                                                    ? 120
                                                    : field === "description"
                                                      ? 10000
                                                      : field === "depo_cabang" ||
                                                          field === "asal_kop"
                                                        ? 150
                                                        : undefined
                                      }
                                      disabled={busy}
                                      value={
                                        type === "money" ? formatMoneyInput(row[field]) : row[field]
                                      }
                                      onChange={(event) => updateField(row.key, field, type, event)}
                                      onBlur={
                                        type === "money"
                                          ? () =>
                                              setTouchedAmounts((current) => ({
                                                ...current,
                                                [`${row.key}:${field}`]: true,
                                              }))
                                          : undefined
                                      }
                                      aria-label={`Baris ${index + 1}: ${label}${isOptional ? ", opsional" : ""}`}
                                      aria-invalid={Boolean(fieldError)}
                                      aria-describedby={fieldError ? fieldId : undefined}
                                    />
                                  )}
                                  {fieldError && (
                                    <span id={fieldId} className="explorer-manual-field-error">
                                      {fieldError}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      ))}
                    </div>
                    {rows.length > 1 && (
                      <div className="explorer-manual-row-actions">
                        <button
                          type="button"
                          className="explorer-manual-remove"
                          aria-label={`Hapus baris ${index + 1}`}
                          disabled={busy}
                          onClick={() => {
                            setRows((current) => current.filter((item) => item.key !== row.key));
                            resetReview();
                          }}
                        >
                          <Trash2 size={16} /> Hapus transaksi
                        </button>
                      </div>
                    )}
                  </fieldset>
                );
              })}
            </div>
            {review && (
              <div ref={reviewRef} className="explorer-manual-review-anchor">
                <ExplorerManualEntryReview
                  rows={review.rows}
                  inputRows={rows}
                  decisions={decisions}
                  reasons={reasons}
                  masterProposals={selectedMasterProposals}
                  canManageMasters={canManageMasters && review.can_manage_masters}
                  canOverwrite={canOverwrite && review.can_overwrite}
                  insertionMode={Boolean(insertionContext)}
                  busy={busy}
                  onDecision={(rowNumber, value) => {
                    setDecisions((current) => ({ ...current, [rowNumber]: value }));
                    setError("");
                  }}
                  onReason={(rowNumber, value) => {
                    setReasons((current) => ({ ...current, [rowNumber]: value }));
                    setError("");
                  }}
                  onEditRow={(rowNumber, field) => {
                    setError("");
                    focusRowField(rowNumber, field);
                  }}
                  onManageMasters={() => {
                    resetReview();
                    onManageMasters();
                  }}
                />
              </div>
            )}
            {error && (
              <div className="explorer-manual-error" role="alert">
                {error}
              </div>
            )}
            {invalidInsertion && (
              <div className="explorer-manual-error" role="alert">
                Posisi sisipan tidak lagi berlaku. Tutup formulir dan pilih posisi lagi.
              </div>
            )}
            {reviewBlocker && (
              <p className="explorer-manual-next-step" role="status">
                {reviewBlocker}
              </p>
            )}
          </div>
          <div className="explorer-manual-entry-actions">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              disabled={busy || rows.length >= 200}
              onClick={() => {
                setRows((current) => [...current, blankRow(insertionContext)]);
                resetReview();
              }}
            >
              <Plus size={15} /> Tambah baris
            </button>
            <div>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={busy}
                onClick={onCancel}
              >
                Batal
              </button>
              {review ? (
                firstInvalidRow ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-kop"
                    disabled={busy}
                    onClick={() =>
                      focusRowField(
                        firstInvalidRow.row_number,
                        Object.keys(firstInvalidRow.field_errors || {})[0],
                      )
                    }
                  >
                    Perbaiki baris {firstInvalidRow.row_number}
                  </button>
                ) : pendingRow ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-kop"
                    disabled={busy}
                    onClick={() =>
                      reviewRef.current
                        ?.querySelector(`[aria-label="Keputusan baris ${pendingRow.row_number}"]`)
                        ?.focus()
                    }
                  >
                    Pilih keputusan baris {pendingRow.row_number}
                  </button>
                ) : needsMasterPermission || !selectedRows.length ? null : (
                  <button
                    type="submit"
                    className="btn btn-sm btn-kop"
                    disabled={busy || invalidInsertion}
                  >
                    {busy ? "Menyimpan..." : `Simpan ${selectedRows.length} transaksi`}
                  </button>
                )
              ) : (
                <button
                  type="submit"
                  className="btn btn-sm btn-kop"
                  disabled={busy || invalidInsertion}
                >
                  {busy ? "Memvalidasi..." : "Validasi"}
                </button>
              )}
            </div>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
}
