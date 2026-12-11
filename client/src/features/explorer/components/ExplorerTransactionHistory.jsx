import "./ExplorerTransactionHistory.css";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { getTransactionRevisions } from "../api/explorerApi";
import { formatDate, formatMoney, getApiErrorMessage } from "../helper/explorerFormat";

export default function ExplorerTransactionHistory({ transactionId }) {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["transaction-revisions", transactionId, page],
    queryFn: () => getTransactionRevisions(transactionId, { page, limit: 10 }),
  });
  const fields = [
    ["transaction_date", "Tanggal"],
    ["period", "Periode"],
    ["pic_name", "PIC"],
    ["department_name_snapshot", "Divisi"],
    ["account_code_snapshot", "No. Akun"],
    ["account_name_snapshot", "Nama akun"],
    ["description", "Keterangan"],
    ["reference_no", "Nomor referensi"],
    ["depo_cabang", "Departemen"],
    ["asal_kop", "Asal KOP"],
    ["debit", "Debet"],
    ["credit", "Kredit"],
    ["kasbon_number", "Nomor kasbon"],
    ["kasbon_amount", "Jumlah kasbon"],
    ["kasbon_realized_at", "Tanggal realisasi"],
    ["deleted_at", "Status penghapusan"],
  ];
  function display(field, value) {
    if (field === "deleted_at")
      return value ? `Trash (${new Date(value).toLocaleString("id-ID")})` : "Aktif";
    if (value == null || value === "") return "-";
    if (["debit", "credit", "kasbon_amount"].includes(field)) return formatMoney(value);
    if (["transaction_date", "kasbon_realized_at"].includes(field)) return formatDate(value);
    return String(value);
  }

  return (
    <div className="explorer-history">
      {query.isPending && <p className="text-secondary small">Memuat riwayat...</p>}
      {query.isError && (
        <p className="text-danger small" role="alert">
          {getApiErrorMessage(query.error)}
        </p>
      )}
      {!query.isPending && !query.isError && !query.data?.rows.length && (
        <p className="text-secondary small">Belum ada riwayat perubahan.</p>
      )}
      {query.data?.rows.map((revision) => {
        const changes = fields.filter(
          ([field]) =>
            String(revision.before?.[field] ?? "") !== String(revision.after?.[field] ?? ""),
        );
        return (
          <article key={revision.id} className="explorer-history-entry">
            <div className="explorer-history-heading">
              <strong>
                Versi {revision.version} · {revision.action}
              </strong>
              <span>{new Date(revision.created_at).toLocaleString("id-ID")}</span>
            </div>
            <p>
              {revision.actor_label || "-"} · {revision.source}
              {revision.reason ? ` · Alasan: ${revision.reason}` : ""}
            </p>
            <div className="explorer-history-changes">
              {(revision.before
                ? changes
                : fields.filter(([field]) => revision.after?.[field] != null)
              ).map(([field, label]) => (
                <div key={field}>
                  <span>{label}</span>
                  <div>
                    {revision.before && (
                      <>
                        <del>{display(field, revision.before[field])}</del>
                        <span aria-hidden="true"> → </span>
                      </>
                    )}
                    <strong>{display(field, revision.after?.[field])}</strong>
                  </div>
                </div>
              ))}
              {changes.length === 0 && revision.before && (
                <span className="text-secondary small">
                  Tidak ada perubahan pada field tampilan.
                </span>
              )}
            </div>
          </article>
        );
      })}
      {query.data?.pagination && query.data.pagination.total_pages > 1 && (
        <div className="explorer-history-pagination">
          <button type="button" onClick={() => setPage((p) => p - 1)} disabled={page === 1}>
            Sebelumnya
          </button>
          <span>
            {page} / {query.data.pagination.total_pages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => p + 1)}
            disabled={page >= query.data.pagination.total_pages}
          >
            Berikutnya
          </button>
        </div>
      )}
    </div>
  );
}
