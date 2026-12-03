import "./ExplorerResetPanel.css";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useAuthStore } from "../../../stores/useAuthStore";
import { executeTransactionReset, getResetOptions, previewTransactionReset } from "../api/resetApi";
import { getApiErrorMessage } from "../helper/explorerFormat";
import {
  canExecuteReset,
  formatResetScope,
  getResetModes,
  RESET_COUNT_LABELS,
} from "../helper/resetState";
import ExplorerResetAudit from "./ExplorerResetAudit";

export default function ExplorerResetPanel({ onClose, onReset, page = false }) {
  const user = useAuthStore((state) => state.user);
  const modes = getResetModes(user);
  const [mode, setMode] = useState(modes[0] ?? "period");
  const [origin, setOrigin] = useState("");
  const [period, setPeriod] = useState("");
  const [preview, setPreview] = useState(null);
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [unknownId, setUnknownId] = useState("");
  const [showAudit, setShowAudit] = useState(false);
  const requestSequence = useRef(0);
  const inFlight = useRef(false);
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  const queryClient = useQueryClient();
  const options = useQuery({ queryKey: ["reset-options"], queryFn: getResetOptions });
  const [year, month] = period.split("-").map(Number);
  const scope =
    mode === "all"
      ? { mode }
      : mode === "origin"
        ? { mode, asal_kop: origin }
        : { mode, asal_kop: origin, year, month };
  const scopeReady =
    modes.includes(mode) &&
    (mode === "all" || Boolean(origin)) &&
    (mode !== "period" || Boolean(year && month));
  const labels = {
    period: "Asal KOP dan bulan laporan",
    origin: "Seluruh periode satu Asal KOP",
    all: "Seluruh transaksi",
  };

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previous = document.activeElement;
    dialogRef.current?.focus();
    function handleKey(event) {
      if (page) return;
      if (event.key === "Escape" && !inFlight.current) closeRef.current();
      if (event.key !== "Tab") return;
      const controls = Array.from(
        dialogRef.current?.querySelectorAll('button, select, input, summary, [tabindex="0"]') ?? [],
      ).filter((element) => !element.disabled && element.getClientRects().length);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === dialogRef.current)
      ) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      requestSequence.current += 1;
      document.removeEventListener("keydown", handleKey);
      previous?.focus();
    };
  }, [page]);

  function changeScope(setter, value) {
    requestSequence.current += 1;
    setter(value);
    setPreview(null);
    setConfirmation("");
    setError("");
    setResult(null);
    setUnknownId("");
  }

  async function loadPreview() {
    if (!scopeReady || inFlight.current) return;
    const sequence = ++requestSequence.current;
    setPending(true);
    inFlight.current = true;
    setError("");
    setConfirmation("");
    setPreview(null);
    try {
      const next = await previewTransactionReset(scope);
      if (requestSequence.current === sequence) {
        setPreview(next);
        setResult(null);
        setUnknownId("");
      }
    } catch (err) {
      if (requestSequence.current === sequence) setError(getApiErrorMessage(err));
    } finally {
      setPending(false);
      inFlight.current = false;
    }
  }

  async function execute() {
    if (inFlight.current || !canExecuteReset({ preview, scope, confirmation, pending })) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    const id = preview.preview_id;
    try {
      const completed = await executeTransactionReset({ preview_id: id, confirmation });
      setResult(completed);
      setPreview(null);
      setConfirmation("");
      onReset();
      await queryClient.invalidateQueries({ queryKey: ["reset-audit"] });
    } catch (err) {
      setPreview(null);
      setConfirmation("");
      if (!err.response || err.response.status >= 500) {
        setUnknownId(id);
        setError(
          "Hasil reset belum dapat dipastikan. Periksa catatan pelaksanaan sebelum mencoba lagi.",
        );
        setShowAudit(true);
      } else setError(getApiErrorMessage(err));
    } finally {
      setPending(false);
      inFlight.current = false;
    }
  }

  return (
    <div className={page ? "management-page-content" : "explorer-modal-backdrop"}>
      <section
        className="explorer-modal-card explorer-reset-card"
        ref={dialogRef}
        tabIndex={-1}
        role={page ? undefined : "dialog"}
        aria-modal={page ? undefined : "true"}
        aria-labelledby="reset-title"
        aria-busy={pending}
      >
        <header className="explorer-modal-header">
          <h2 id="reset-title">Reset Data Transaksi</h2>
          <button
            type="button"
            className="btn explorer-modal-close"
            disabled={pending}
            onClick={onClose}
            aria-label="Tutup reset"
          >
            <X size={19} />
          </button>
        </header>
        <div className="explorer-modal-body">
          <p className="small text-secondary">
            Transaksi, Trash, revisi, dan data import pada cakupan pilihan akan dihapus permanen.
            Master dan akun tetap tersedia.
          </p>
          {options.isError && (
            <p role="alert">
              {getApiErrorMessage(options.error)}{" "}
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => options.refetch()}
              >
                Coba lagi
              </button>
            </p>
          )}
          <fieldset disabled={pending || options.isPending} className="explorer-reset-fields">
            <label>
              Cakupan reset
              <select
                className="form-select form-select-sm"
                value={mode}
                onChange={(event) => changeScope(setMode, event.target.value)}
              >
                {modes.map((value) => (
                  <option key={value} value={value}>
                    {labels[value]}
                  </option>
                ))}
              </select>
            </label>
            {mode !== "all" && (
              <label>
                Asal KOP
                <select
                  className="form-select form-select-sm"
                  value={origin}
                  onChange={(event) => changeScope(setOrigin, event.target.value)}
                >
                  <option value="">Pilih Asal KOP</option>
                  {options.data?.origins.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {mode === "period" && (
              <label>
                Bulan laporan
                <select
                  className="form-select form-select-sm"
                  value={period}
                  onChange={(event) => changeScope(setPeriod, event.target.value)}
                >
                  <option value="">Pilih bulan laporan</option>
                  {options.data?.reports.map((report) => (
                    <option
                      key={`${report.year}-${report.month}`}
                      value={`${report.year}-${report.month}`}
                    >
                      {String(report.month).padStart(2, "0")}/{report.year}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </fieldset>
          <p className="small text-secondary mt-2">
            Reset per bulan mencakup draft dengan periode yang sudah diketahui. Draft tanpa periode
            dapat dibersihkan lewat reset per Asal KOP atau semua.
          </p>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            disabled={!scopeReady || pending || options.isError}
            onClick={loadPreview}
          >
            {pending ? "Memproses…" : "Periksa data yang akan dihapus"}
          </button>
          {preview && (
            <section
              className="explorer-reset-preview mt-3"
              aria-label="Preview reset"
              aria-live="polite"
            >
              <strong>{formatResetScope(preview.scope)}</strong>
              <dl className="explorer-reset-counts">
                {Object.entries(RESET_COUNT_LABELS).map(([key, label]) => (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>{preview.counts[key]}</dd>
                  </div>
                ))}
              </dl>
              {preview.conflicts.map((message) => (
                <p key={message} className="text-danger small" role="alert">
                  {message}
                </p>
              ))}
              {!preview.conflicts.length && (
                <>
                  <label className="d-block small">
                    Ketik RESET untuk menghapus permanen
                    <input
                      className="form-control form-control-sm mt-1"
                      value={confirmation}
                      onChange={(event) => setConfirmation(event.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                      disabled={pending}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger mt-2"
                    disabled={!canExecuteReset({ preview, scope, confirmation, pending })}
                    onClick={execute}
                  >
                    Hapus permanen
                  </button>
                </>
              )}
            </section>
          )}
          {error && (
            <p className="alert alert-danger small mt-3" role="alert">
              {error}
            </p>
          )}
          {unknownId && <p className="small text-break">ID pelaksanaan {unknownId}</p>}
          {result && (
            <p className="alert alert-success small mt-3" role="status">
              Reset selesai.{" "}
              {result.deleted_counts.active_transactions +
                result.deleted_counts.trashed_transactions}{" "}
              transaksi dihapus. ID catatan {result.audit_id}
            </p>
          )}
          {user?.permissions.includes("audit.view") && (
            <div className="mt-3">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                aria-expanded={showAudit}
                onClick={() => setShowAudit(!showAudit)}
              >
                Catatan pelaksanaan reset
              </button>
              {showAudit && <ExplorerResetAudit />}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
