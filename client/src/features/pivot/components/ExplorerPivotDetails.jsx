import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ChevronLeft, ChevronRight, FileSearch, RefreshCw } from "lucide-react";
import { useState } from "react";

import { getExplorerPivotDetails } from "../../explorer/api/explorerApi";
import { formatMoney, getApiErrorMessage } from "../../explorer/helper/explorerFormat";

export default function ExplorerPivotDetails({
  filters,
  rowDimension,
  rowKey,
  columnDimension,
  columnKey,
  title,
  drilldown,
  onDrilldown,
  getLocalDetails,
}) {
  const [page, setPage] = useState(1);
  const params = {
    ...filters,
    row_dimension: rowDimension,
    row_key: rowKey,
    column_dimension: columnDimension,
    column_key: columnDimension === "none" ? "" : columnKey,
    page,
  };
  const query = useQuery({
    queryKey: ["explorer-pivot-details", params],
    queryFn: () => getExplorerPivotDetails(params),
    enabled: !getLocalDetails,
  });
  const details = getLocalDetails ? getLocalDetails(params) : query.data;
  const rows = details?.rows || [];
  const pagination = details?.pagination;
  const pending = !getLocalDetails && query.isPending;
  const success = Boolean(getLocalDetails) || query.isSuccess;

  return (
    <div className="kop-pivot-details" aria-label={`Rincian transaksi ${title}`}>
      <header className="kop-pivot-details-header">
        <div>
          <div className="kop-pivot-details-eyebrow">
            <FileSearch size={14} /> RINCIAN TRANSAKSI
          </div>
          <h3>{title}</h3>
          <p>
            Keterangan dan penggunaan kas dari kelompok ini ·{" "}
            {pagination ? `${pagination.total} transaksi` : "Memuat..."}
          </p>
        </div>
        {drilldown && (
          <button
            type="button"
            className="btn btn-sm btn-outline-success"
            onClick={() => onDrilldown(drilldown)}
          >
            Lihat di Tabel <ArrowUpRight size={14} />
          </button>
        )}
      </header>
      {pending && <div className="kop-pivot-details-message">Memuat rincian transaksi...</div>}
      {!getLocalDetails && query.isError && (
        <div className="alert alert-warning m-3 small" role="alert">
          Gagal memuat rincian: {getApiErrorMessage(query.error)}{" "}
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary ms-2"
            onClick={() => query.refetch()}
          >
            <RefreshCw size={14} /> Muat ulang
          </button>
        </div>
      )}
      {success && rows.length === 0 && (
        <div className="kop-pivot-details-message">Tidak ada transaksi untuk kelompok ini.</div>
      )}
      {success && rows.length > 0 && (
        <>
          <div
            className="kop-pivot-details-scroll"
            tabIndex={0}
            aria-label="Tabel rincian transaksi dapat digulir horizontal"
          >
            <table className="kop-pivot-details-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Keterangan / Keperluan</th>
                  <th>PIC</th>
                  <th>Departemen</th>
                  <th>Akun</th>
                  <th>Referensi</th>
                  <th>Debet</th>
                  <th>Kredit</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id}>
                    <td>{item.transaction_date}</td>
                    <td className="kop-pivot-description">{item.description || "-"}</td>
                    <td>{item.pic_name || "-"}</td>
                    <td>{item.department?.name || "-"}</td>
                    <td title={item.account?.name || ""}>
                      {item.account ? `${item.account.code}: ${item.account.name}` : "-"}
                    </td>
                    <td>{item.reference_no || "-"}</td>
                    <td className="kop-pivot-money">{formatMoney(item.debit)}</td>
                    <td className="kop-pivot-money">{formatMoney(item.credit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <footer className="kop-pivot-details-footer">
            <span>
              Menampilkan {rows.length} dari {pagination?.total || rows.length} transaksi · Halaman{" "}
              {page} dari {pagination?.total_pages || 1}
            </span>
            <div className="d-flex gap-1">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={page <= 1 || query.isFetching}
                onClick={() => setPage((current) => current - 1)}
                aria-label="Halaman rincian sebelumnya"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={page >= (pagination?.total_pages || 1) || query.isFetching}
                onClick={() => setPage((current) => current + 1)}
                aria-label="Halaman rincian berikutnya"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
