import "./ImportRollbackPanel.css";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw, X } from "lucide-react";
import { useState } from "react";

import { getApiErrorMessage } from "../../explorer/helper/explorerFormat";
import { getRollbackBatches, getRollbackPreview, performBatchRollback } from "../api/rollbackApi";

export default function ImportRollbackPanel({ onClose, page = false }) {
  const [batchId, setBatchId] = useState("");
  const [reason, setReason] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const queryClient = useQueryClient();
  const batchesQuery = useQuery({ queryKey: ["rollback-batches"], queryFn: getRollbackBatches });
  const previewQuery = useQuery({
    queryKey: ["rollback-preview", batchId],
    queryFn: () => getRollbackPreview(batchId),
    enabled: Boolean(batchId),
  });
  const preview = previewQuery.data;
  const actionable =
    preview &&
    preview.summary.safe_transactions +
      preview.summary.blocked_transactions +
      preview.summary.safe_masters +
      preview.summary.blocked_masters >
      0;

  async function handleRollback() {
    if (!preview || !acknowledged || reason.trim().length < 5 || !actionable || working) return;
    setWorking(true);
    setError("");
    try {
      const response = await performBatchRollback(batchId, {
        expected_rollback_revision: preview.rollback_revision,
        mode: "safe_only",
        reason: reason.trim(),
        confirm: true,
      });
      setResult(response);
      setAcknowledged(false);
      setReason("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["rollback-batches"] }),
        queryClient.invalidateQueries({ queryKey: ["rollback-preview"] }),
        queryClient.invalidateQueries({ queryKey: ["transactions"] }),
        queryClient.invalidateQueries({ queryKey: ["explorer-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["explorer-options"] }),
        queryClient.invalidateQueries({ queryKey: ["deleted-transactions"] }),
      ]);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setWorking(false);
    }
  }

  return (
    <div
      className={page ? "management-page-content" : "explorer-modal-backdrop"}
      onMouseDown={(event) => {
        if (!page && event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="explorer-modal-card import-rollback-card"
        role={page ? undefined : "dialog"}
        aria-modal={page ? undefined : "true"}
        aria-labelledby="rollback-title"
      >
        <header className="explorer-modal-header">
          <div>
            <div className="small text-secondary">Audit & Riwayat Import</div>
            <h2 id="rollback-title">
              <RotateCcw size={18} className="me-2" />
              Safe Rollback Batch
            </h2>
          </div>
          <button className="btn explorer-modal-close" onClick={onClose} aria-label="Tutup">
            <X size={19} />
          </button>
        </header>
        <div className="explorer-modal-body">
          <p className="small text-secondary">
            Pembatalan bersifat kompensasi: transaksi yang belum diubah akan dipulihkan/dipindah ke
            Trash; riwayat tidak dihapus. Konflik tetap perlu review manual.
          </p>
          <label className="form-label small" htmlFor="rollback-batch">
            Pilih batch import
          </label>
          <select
            id="rollback-batch"
            className="form-select form-select-sm"
            value={batchId}
            onChange={(event) => {
              setBatchId(event.target.value);
              setResult(null);
              setError("");
              setAcknowledged(false);
            }}
          >
            <option value="">Pilih batch...</option>
            {(batchesQuery.data || [])
              .filter((b) => b.status !== "rolled_back")
              .map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.filename}: {batch.status} · {batch.inserted_count} baru,{" "}
                  {batch.updated_count} revisi
                </option>
              ))}
          </select>
          {batchesQuery.isError && (
            <p className="small text-danger mt-2">{getApiErrorMessage(batchesQuery.error)}</p>
          )}
          {previewQuery.isPending && batchId && (
            <p className="small text-secondary mt-3">Memeriksa pengaruh rollback...</p>
          )}
          {previewQuery.isError && (
            <p className="small text-danger mt-3">{getApiErrorMessage(previewQuery.error)}</p>
          )}
          {preview && (
            <div className="mt-3">
              <div className="import-rollback-counts">
                <div>
                  <strong>{preview.summary.safe_transactions}</strong>
                  <span>Transaksi aman</span>
                </div>
                <div>
                  <strong>{preview.summary.blocked_transactions}</strong>
                  <span>Konflik transaksi</span>
                </div>
                <div>
                  <strong>{preview.summary.safe_masters}</strong>
                  <span>Master aman</span>
                </div>
                <div>
                  <strong>{preview.summary.blocked_masters}</strong>
                  <span>Master perlu review</span>
                </div>
              </div>
              <div className="import-rollback-notice mt-3">
                Preview merupakan perkiraan saat ini. Server memeriksa versi dan dependensi kembali
                saat konfirmasi. Master dapat menjadi aman setelah transaksi batch dibatalkan.
              </div>
              {(preview.rows.some((row) => row.state === "blocked") ||
                preview.masters.some((row) => row.state === "blocked")) && (
                <div className="import-rollback-conflicts mt-3">
                  <strong>Potensi konflik (tidak dibatalkan otomatis)</strong>
                  {preview.rows
                    .filter((row) => row.state === "blocked")
                    .slice(0, 12)
                    .map((row) => (
                      <p key={row.id}>
                        Baris {row.row_number}: {row.reason}
                      </p>
                    ))}
                  {preview.masters
                    .filter((row) => row.state === "blocked")
                    .slice(0, 12)
                    .map((row) => (
                      <p key={row.id}>
                        Master {row.name}: {row.reason}
                      </p>
                    ))}
                </div>
              )}
              <details className="mt-3 import-rollback-details">
                <summary className="small fw-semibold">Lihat dampak per baris dan master</summary>
                <div className="table-responsive mt-2">
                  <table className="table table-sm small">
                    <thead>
                      <tr>
                        <th>Sumber</th>
                        <th>Keputusan</th>
                        <th>Status</th>
                        <th>Alasan jika tertahan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.rows.slice(0, 30).map((row) => (
                        <tr key={row.id}>
                          <td>Baris {row.row_number}</td>
                          <td>{row.operation || row.decision}</td>
                          <td>{row.state}</td>
                          <td>{row.reason || "-"}</td>
                        </tr>
                      ))}
                      {preview.masters.slice(0, 30).map((row) => (
                        <tr key={row.id}>
                          <td>Master: {row.name}</td>
                          <td>{row.operation || row.type}</td>
                          <td>{row.state}</td>
                          <td>{row.reason || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {(preview.rows.length > 30 || preview.masters.length > 30) && (
                  <p className="small text-secondary">
                    Menampilkan 30 baris transaksi dan 30 master pertama; semua item tetap diperiksa
                    server.
                  </p>
                )}
              </details>
              {actionable && (
                <div className="mt-3">
                  <label className="form-label small" htmlFor="rollback-reason">
                    Alasan rollback batch
                  </label>
                  <textarea
                    id="rollback-reason"
                    className="form-control form-control-sm"
                    rows={2}
                    maxLength={1000}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Minimal 5 karakter"
                  />
                  <label className="d-flex align-items-start gap-2 mt-3 small">
                    <input
                      type="checkbox"
                      checked={acknowledged}
                      onChange={(e) => setAcknowledged(e.target.checked)}
                    />
                    Saya memahami rollback hanya membatalkan perubahan yang masih aman; konflik
                    tidak akan ditimpa.
                  </label>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger mt-3"
                    disabled={working || reason.trim().length < 5 || !acknowledged}
                    onClick={handleRollback}
                  >
                    {working ? "Memproses..." : "Konfirmasi Safe Rollback"}
                  </button>
                </div>
              )}
            </div>
          )}
          {result && (
            <div
              className={`alert mt-3 small ${result.status === "rolled_back" ? "alert-success" : "alert-warning"}`}
            >
              <strong>
                {result.status === "rolled_back"
                  ? "Rollback selesai"
                  : "Rollback sebagian, perlu review manual"}
              </strong>
              <div>
                {result.summary.reverted_transactions} transaksi dan{" "}
                {result.summary.reverted_masters} master berhasil dibatalkan.
              </div>
              {(result.summary.blocked || []).slice(0, 12).map((item, index) => (
                <div key={index}>
                  Konflik: {item.row_number ? `Baris ${item.row_number}: ` : "Master: "}
                  {item.reason}
                </div>
              ))}
            </div>
          )}
          {error && <div className="alert alert-danger mt-3 small">{error}</div>}
        </div>
        <footer className="explorer-modal-footer">
          <button className="btn btn-sm btn-outline-secondary" onClick={onClose}>
            Tutup
          </button>
        </footer>
      </section>
    </div>
  );
}
