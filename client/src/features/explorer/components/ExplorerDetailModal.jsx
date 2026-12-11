import "./ExplorerDetailModal.css";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { History, Pencil, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";

import { useAuthStore } from "../../../stores/useAuthStore";
import { deleteTransaction, getTransactionDetail } from "../api/explorerApi";
import {
  formatDate,
  formatMoney,
  formatReport,
  getApiErrorMessage,
} from "../helper/explorerFormat";
import ExplorerEditTransactionForm from "./ExplorerEditTransactionForm";
import ExplorerTransactionHistory from "./ExplorerTransactionHistory";

export default function ExplorerDetailModal({ transactionId, onClose }) {
  const [mode, setMode] = useState("detail");
  const [notice, setNotice] = useState("");
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const user = useAuthStore((state) => state.user);
  const canEdit = Boolean(user?.permissions?.includes("transactions.edit"));
  const canDelete = Boolean(user?.permissions?.includes("transactions.delete"));
  const canAudit = Boolean(user?.permissions?.includes("audit.view"));
  const queryClient = useQueryClient();
  const { data, isPending, error } = useQuery({
    queryKey: ["transaction-detail", transactionId],
    queryFn: () => getTransactionDetail(transactionId),
    enabled: Boolean(transactionId),
  });

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleSaved(message) {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["transaction-detail", transactionId] }),
      queryClient.invalidateQueries({ queryKey: ["transactions"] }),
      queryClient.invalidateQueries({ queryKey: ["explorer-summary"] }),
      queryClient.invalidateQueries({ queryKey: ["explorer-options"] }),
      queryClient.invalidateQueries({ queryKey: ["transaction-revisions", transactionId] }),
    ]);
    setNotice(message);
    setMode("detail");
  }

  async function handleDelete() {
    if (!data || deleteReason.trim().length < 3 || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteTransaction(transactionId, {
        expected_version: data.version,
        reason: deleteReason.trim(),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["transactions"] }),
        queryClient.invalidateQueries({ queryKey: ["explorer-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["explorer-options"] }),
        queryClient.invalidateQueries({ queryKey: ["deleted-transactions"] }),
      ]);
      onClose();
    } catch (err) {
      setDeleteError(getApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="explorer-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="explorer-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="explorer-detail-title"
      >
        <header className="explorer-modal-header">
          <div>
            <div className="small text-secondary">Rincian Data Explorer</div>
            <h2 id="explorer-detail-title">
              {mode === "edit"
                ? "Ubah Transaksi"
                : mode === "history"
                  ? "Riwayat Transaksi"
                  : mode === "delete"
                    ? data?.kasbon ? "Hapus Kasbon" : "Hapus Sementara"
                    : "Detail Transaksi"}
            </h2>
          </div>
          <button
            className="btn btn-sm explorer-modal-close"
            onClick={onClose}
            aria-label="Tutup detail"
          >
            <X size={20} />
          </button>
        </header>
        {notice && mode === "detail" && (
          <div className="alert alert-success py-2 mx-3 mt-3 mb-0 small" role="status">
            {notice}
          </div>
        )}
        {isPending ? (
          <p className="explorer-modal-message">Memuat detail...</p>
        ) : error ? (
          <p className="explorer-modal-message text-danger">{getApiErrorMessage(error)}</p>
        ) : (
          data && (
            <>
              {mode === "delete" ? (
                <div className="explorer-modal-body">
                  <div className="alert alert-warning small">
                    {data.kasbon
                      ? "Kasbon dan transaksi KOP akan dihapus dan tidak dapat dipulihkan. Perubahan tersimpan dalam audit."
                      : "Transaksi hanya akan dipindahkan ke Deleted Transactions, bukan dihapus permanen. Perubahan tersimpan dalam audit."}
                  </div>
                  <p className="small">
                    <strong>{data.description}</strong> · Versi {data.version}
                  </p>
                  {data.record_type === "opening_balance" && (
                    <p className="small text-danger">
                      Menghapus saldo awal membuat laporan ini tidak memiliki dasar saldo aktif
                      sampai dipulihkan.
                    </p>
                  )}
                  <label className="form-label small" htmlFor="delete-reason">
                    Alasan penghapusan
                  </label>
                  <textarea
                    id="delete-reason"
                    className="form-control form-control-sm"
                    rows={3}
                    maxLength={1000}
                    value={deleteReason}
                    onChange={(event) => setDeleteReason(event.target.value)}
                    placeholder="Alasan minimal 3 karakter"
                  />
                  {deleteError && <div className="text-danger small mt-2">{deleteError}</div>}
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger mt-3"
                    disabled={deleting || deleteReason.trim().length < 3}
                    onClick={handleDelete}
                  >
                    {deleting ? "Menghapus..." : data.kasbon ? "Konfirmasi Hapus Kasbon" : "Konfirmasi Hapus Sementara"}
                  </button>
                </div>
              ) : mode === "edit" ? (
                <ExplorerEditTransactionForm
                  key={`${data.id}:${data.version}`}
                  transaction={data}
                  onCancel={() => setMode("detail")}
                  onSaved={handleSaved}
                />
              ) : mode === "history" ? (
                <ExplorerTransactionHistory transactionId={transactionId} />
              ) : (
                <div className="explorer-modal-body">
                  {data.record_type === "opening_balance" && (
                    <div className="explorer-modal-note">
                      Record Saldo Awal tidak termasuk total debet atau kredit operasional.
                    </div>
                  )}
                  <div className="explorer-detail-grid">
                    <div>
                      <span>Laporan</span>
                      <strong>{formatReport(data.report.month, data.report.year)}</strong>
                    </div>
                    <div>
                      <span>Tanggal</span>
                      <strong>{formatDate(data.transaction_date)}</strong>
                    </div>
                    <div>
                      <span>Periode</span>
                      <strong>{data.period}</strong>
                    </div>
                    <div>
                      <span>PIC</span>
                      <strong>{data.pic_name || "-"}</strong>
                    </div>
                    <div>
                      <span>Divisi</span>
                      <strong>{data.department?.name || "-"}</strong>
                    </div>
                    <div>
                      <span>Akun</span>
                      <strong>
                        {data.account ? `${data.account.code}: ${data.account.name}` : "-"}
                      </strong>
                    </div>
                    <div className="explorer-detail-span">
                      <span>Keterangan</span>
                      <strong>{data.description}</strong>
                    </div>
                    <div className="explorer-detail-span">
                      <span>Nomor Referensi</span>
                      <strong>{data.reference_no || "-"}</strong>
                    </div>
                    <div className="explorer-detail-span">
                      <span>Asal KOP</span>
                      <strong>{data.asal_kop || "Belum diisi"}</strong>
                    </div>
                    <div className="explorer-detail-span">
                      <span>Departemen</span>
                      <strong>{data.depo_cabang || "-"}</strong>
                    </div>
                  </div>
                  <div className="explorer-modal-money">
                    <div>
                      <span>Debet</span>
                      <strong>{formatMoney(data.debit)}</strong>
                    </div>
                    <div>
                      <span>Kredit</span>
                      <strong>{formatMoney(data.credit)}</strong>
                    </div>
                    <div>
                      <span>Saldo tercatat di Excel</span>
                      <strong>{formatMoney(data.reported_balance)}</strong>
                    </div>
                  </div>
                  <div className="explorer-modal-meta">
                    Versi {data.version} ·{" "}
                    {data.origin_import_batch
                      ? `Asal: ${data.origin_import_batch.label}`
                      : "Input manual"}
                  </div>
                </div>
              )}
            </>
          )
        )}
        <footer className="explorer-modal-footer" style={{ gap: 8 }}>
          {mode !== "detail" && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary me-auto"
              onClick={() => setMode("detail")}
            >
              Kembali
            </button>
          )}
          {mode === "detail" && data && (
            <>
              {canDelete && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger"
                  onClick={() => {
                    setDeleteReason("");
                    setDeleteError("");
                    setMode("delete");
                  }}
                >
                  <Trash2 size={15} className="me-1" /> Hapus
                </button>
              )}
              {canAudit && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => {
                    setNotice("");
                    setMode("history");
                  }}
                >
                  <History size={15} className="me-1" /> Riwayat
                </button>
              )}
              {canEdit && ["transaction", "opening_balance"].includes(data.record_type) && (
                <button
                  type="button"
                  className="btn btn-sm btn-kop"
                  onClick={() => {
                    setNotice("");
                    setMode("edit");
                  }}
                >
                  <Pencil size={15} className="me-1" /> Ubah
                </button>
              )}
            </>
          )}
          <button className="btn btn-sm btn-outline-secondary" onClick={onClose}>
            Tutup
          </button>
        </footer>
      </section>
    </div>
  );
}
