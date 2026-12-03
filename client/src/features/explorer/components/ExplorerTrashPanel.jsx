import "./ExplorerTrashPanel.css";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Trash2, X } from "lucide-react";
import { useState } from "react";

import { getDeletedTransactions, restoreDeletedTransaction } from "../api/explorerApi";
import { formatDate, formatMoney, getApiErrorMessage } from "../helper/explorerFormat";

export default function ExplorerTrashPanel({ onClose, page: isPage = false }) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const query = useQuery({
    queryKey: ["deleted-transactions", page],
    queryFn: () => getDeletedTransactions({ page, limit: 15 }),
  });
  const rows = query.data?.rows || [];

  async function handleRestore() {
    if (!selected || reason.trim().length < 3 || working) return;
    setWorking(true);
    setError("");
    try {
      await restoreDeletedTransaction(selected.id, {
        expected_version: selected.version,
        reason: reason.trim(),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["deleted-transactions"] }),
        queryClient.invalidateQueries({ queryKey: ["transactions"] }),
        queryClient.invalidateQueries({ queryKey: ["explorer-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["explorer-options"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);
      setSelected(null);
      setReason("");
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setWorking(false);
    }
  }

  return (
    <div
      className={isPage ? "management-page-content" : "explorer-modal-backdrop"}
      onMouseDown={(event) => {
        if (!isPage && event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="explorer-modal-card explorer-trash-card"
        role={isPage ? undefined : "dialog"}
        aria-modal={isPage ? undefined : "true"}
        aria-labelledby="trash-title"
      >
        <header className="explorer-modal-header">
          <div>
            <div className="small text-secondary">Manajemen Data Explorer</div>
            <h2 id="trash-title">
              <Trash2 size={18} className="me-2" />
              Deleted Transactions
            </h2>
          </div>
          <button
            type="button"
            className="btn explorer-modal-close"
            onClick={onClose}
            aria-label="Tutup Trash"
          >
            <X size={19} />
          </button>
        </header>
        <div className="explorer-modal-body">
          <p className="text-secondary small">
            Transaksi di sini belum dihapus permanen. Pemulihan akan membuat revisi audit baru.
          </p>
          {query.isPending ? (
            <p className="small text-secondary">Memuat Trash...</p>
          ) : query.isError ? (
            <div className="alert alert-danger small">{getApiErrorMessage(query.error)}</div>
          ) : rows.length === 0 ? (
            <div className="explorer-trash-empty">Belum ada transaksi di Trash.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm align-middle explorer-trash-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Keterangan</th>
                    <th>Nominal</th>
                    <th>Dihapus</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td className="text-nowrap">{formatDate(row.transaction_date)}</td>
                      <td>
                        {row.description}
                        <div className="small text-secondary">
                          Versi {row.version} ·{" "}
                          {row.record_type === "opening_balance" ? "Saldo awal" : "Transaksi"}
                        </div>
                      </td>
                      <td className="text-nowrap">
                        {formatMoney(row.debit !== "0.00" ? row.debit : row.credit)}
                      </td>
                      <td className="text-nowrap">{formatDate(row.deleted_at?.slice(0, 10))}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-success text-nowrap"
                          onClick={() => {
                            setSelected(row);
                            setReason("");
                            setError("");
                          }}
                        >
                          <RotateCcw size={14} className="me-1" />
                          Restore
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="d-flex align-items-center justify-content-between mt-3 small text-secondary">
            <span>{query.data?.pagination?.total || 0} record di Trash</span>
            <div className="d-flex gap-2">
              <button
                className="btn btn-sm btn-outline-secondary"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                Sebelumnya
              </button>
              <button
                className="btn btn-sm btn-outline-secondary"
                disabled={page >= (query.data?.pagination?.total_pages || 1)}
                onClick={() => setPage(page + 1)}
              >
                Berikutnya
              </button>
            </div>
          </div>
          {selected && (
            <div className="explorer-trash-confirm mt-3">
              <strong>Pulihkan transaksi?</strong>
              <p className="small mt-2 mb-2">
                {selected.description} (versi {selected.version}). Saldo awal hanya bisa dipulihkan
                jika belum ada saldo awal aktif lain.
              </p>
              <label className="form-label small" htmlFor="trash-reason">
                Alasan pemulihan
              </label>
              <textarea
                id="trash-reason"
                className="form-control form-control-sm"
                rows={2}
                maxLength={1000}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Alasan minimal 3 karakter"
              />
              {error && <p className="text-danger small mt-2 mb-0">{error}</p>}
              <div className="d-flex justify-content-end gap-2 mt-2">
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setSelected(null)}
                >
                  Batal
                </button>
                <button
                  className="btn btn-sm btn-success"
                  disabled={working || reason.trim().length < 3}
                  onClick={handleRestore}
                >
                  {working ? "Memulihkan..." : "Konfirmasi Restore"}
                </button>
              </div>
            </div>
          )}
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
