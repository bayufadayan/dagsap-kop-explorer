import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { getTransactionResetAudit } from "../api/resetApi";
import { getApiErrorMessage } from "../helper/explorerFormat";
import { formatResetScope } from "../helper/resetState";

export default function ExplorerResetAudit() {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["reset-audit", page],
    queryFn: () => getTransactionResetAudit({ page, limit: 10 }),
    refetchInterval: 10000,
  });
  const labels = {
    started: "Hasil belum diketahui",
    succeeded: "Selesai",
    failed: "Gagal, data dikembalikan",
  };
  return (
    <section className="explorer-reset-audit" aria-label="Catatan pelaksanaan reset">
      <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
        <h3 className="h6 mb-0">Catatan reset</h3>
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
        >
          Muat ulang
        </button>
      </div>
      {query.isPending && <p role="status">Memuat catatan…</p>}
      {query.isError && <p role="alert">{getApiErrorMessage(query.error)}</p>}
      {query.isSuccess && !query.data.rows.length && (
        <p className="small text-secondary">Belum ada pelaksanaan reset.</p>
      )}
      {query.data?.rows.map((row) => (
        <article key={row.id} className="explorer-reset-audit-entry">
          <strong>{formatResetScope(row.scope)}</strong>
          <span>{labels[row.state] ?? row.state}</span>
          <span>
            {row.actor} · {new Date(row.started_at ?? row.created_at).toLocaleString("id-ID")}
          </span>
          <span>
            {row.counts.active_transactions + row.counts.trashed_transactions} transaksi ·{" "}
            {row.counts.import_batches} batch
          </span>
          <small>ID {row.id}</small>
          {row.error_code && <small>Kode {row.error_code}</small>}
        </article>
      ))}
      {(query.data?.pagination.total_pages ?? 0) > 1 && (
        <div className="d-flex align-items-center justify-content-end gap-2 mt-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Sebelumnya
          </button>
          <span className="small">Halaman {page}</span>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            disabled={page >= query.data.pagination.total_pages}
            onClick={() => setPage(page + 1)}
          >
            Berikutnya
          </button>
        </div>
      )}
    </section>
  );
}
