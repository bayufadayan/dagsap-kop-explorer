import "./ExplorerTable.css";

import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Database,
  FileSpreadsheet,
  LoaderCircle,
  Plus,
} from "lucide-react";
import { useState } from "react";

import { EXPLORER_COLUMNS } from "../../views/helper/viewsColumns";
import { formatDate, formatMoney } from "../helper/explorerFormat";
import ExplorerManualEntry from "./ExplorerManualEntry";

export default function ExplorerTable({
  rows,
  pagination,
  loading,
  error,
  onRetry,
  onSort,
  sortBy,
  sortOrder,
  onPage,
  onDetail,
  hasReports,
  visibleColumns,
  canCreate,
  defaultYear,
  defaultMonth,
  onCreate,
  onValidate,
  canManageMasters,
  canOverwrite,
  onManageMasters,
}) {
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [notice, setNotice] = useState("");
  const shownColumns = EXPLORER_COLUMNS.filter((column) => visibleColumns.includes(column.key));
  const sortableColumns = ["transaction_date", "pic_name", "description", "debit", "credit"];
  const totalPages = Math.max(pagination?.total_pages || 0, 1);
  const currentPage = pagination?.page || 1;

  return (
    <section className="explorer-table-panel">
      <div className="explorer-table-heading">
        <div>
          <h2>Daftar Transaksi</h2>
          <p aria-live="polite">
            {loading
              ? "Memuat data..."
              : `${(pagination?.total ?? 0).toLocaleString("id-ID")} record ditemukan`}
          </p>
        </div>
        <div className="explorer-table-heading-actions">
          {canCreate && (
            <button
              type="button"
              className="btn btn-sm btn-kop"
              aria-expanded={showManualEntry}
              onClick={() => {
                setNotice("");
                setShowManualEntry((open) => !open);
              }}
            >
              <Plus size={15} /> {showManualEntry ? "Tutup" : "Tambah transaksi"}
            </button>
          )}
          <span className="explorer-data-status">Sumber: database</span>
        </div>
      </div>
      {notice && (
        <p className="explorer-table-notice" role="status">
          {notice}
        </p>
      )}
      {showManualEntry && (
        <ExplorerManualEntry
          defaultYear={defaultYear}
          defaultMonth={defaultMonth}
          onSave={onCreate}
          onValidate={onValidate}
          canManageMasters={canManageMasters}
          canOverwrite={canOverwrite}
          onManageMasters={onManageMasters}
          onCancel={() => setShowManualEntry(false)}
          onSaved={(result) => {
            setShowManualEntry(false);
            const masters = result.masters_created || {};
            const createdMasters = [
              ["akun", masters.accounts],
              ["departemen", masters.departments],
              ["PIC", masters.pics],
            ]
              .filter(([, count]) => count > 0)
              .map(([label, count]) => `${count} ${label}`)
              .join(", ");
            setNotice(
              `${result.inserted} transaksi ditambahkan, ${result.updated} ditimpa, ${result.skipped} dilewati.${createdMasters ? ` Master baru: ${createdMasters}.` : ""}`,
            );
          }}
        />
      )}
      {error ? (
        <div className="explorer-table-state" role="alert">
          <p>Gagal memuat transaksi: {error}</p>
          <button className="btn btn-sm btn-outline-secondary" onClick={onRetry}>
            Coba Lagi
          </button>
        </div>
      ) : loading ? (
        <div className="explorer-table-state">
          <LoaderCircle className="explorer-spin" size={25} />
          <p>Memuat transaksi...</p>
        </div>
      ) : !rows.length ? (
        <div className="explorer-table-state">
          <div className="explorer-table-empty-icon">
            {hasReports ? <Database size={25} /> : <FileSpreadsheet size={25} />}
          </div>
          <h3>{hasReports ? "Tidak ada transaksi yang cocok" : "Belum ada laporan KOP"}</h3>
          <p>
            {hasReports
              ? "Coba sesuaikan pencarian atau filter. Data asli tetap aman di database."
              : canCreate
                ? "Database masih kosong. Tambah transaksi secara manual atau gunakan Excel Inspector untuk mengimpor laporan."
                : "Database masih kosong. Gunakan Excel Inspector untuk mengimpor laporan."}
          </p>
        </div>
      ) : (
        <div className="explorer-table-scroll">
          <table
            className="explorer-data-table"
            style={{ minWidth: Math.max(580, shownColumns.length * 125 + 78) }}
          >
            <thead>
              <tr>
                <th scope="col" className="explorer-action-heading">
                  Detail
                </th>
                {shownColumns.map((column) => (
                  <th
                    scope="col"
                    key={column.key}
                    aria-sort={
                      sortableColumns.includes(column.key) && sortBy === column.key
                        ? sortOrder === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className={
                      ["debit", "credit", "reported_balance"].includes(column.key) ? "text-end" : ""
                    }
                  >
                    {sortableColumns.includes(column.key) ? (
                      <button type="button" onClick={() => onSort(column.key)}>
                        {column.label}
                        {sortBy === column.key &&
                          (sortOrder === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
                      </button>
                    ) : (
                      column.label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className={row.record_type === "opening_balance" ? "explorer-opening-row" : ""}
                >
                  <td className="explorer-action-cell">
                    <button
                      type="button"
                      className="explorer-row-detail"
                      aria-label={`Lihat detail ${row.description || "transaksi"}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onDetail(row.id);
                      }}
                    >
                      Lihat <ChevronRight size={13} />
                    </button>
                  </td>
                  {shownColumns.map((column) => (
                    <td
                      key={column.key}
                      className={
                        column.key === "transaction_date"
                          ? "text-nowrap explorer-cell-date"
                          : column.key === "description"
                            ? "explorer-description"
                            : column.key === "debit"
                              ? "text-end text-nowrap explorer-debit"
                              : column.key === "credit"
                                ? "text-end text-nowrap explorer-credit"
                                : column.key === "reported_balance"
                                  ? "text-end text-nowrap"
                                  : ""
                      }
                      style={
                        column.key === "transaction_date" && row.origin_import_batch?.color
                          ? { borderLeft: `3px solid ${row.origin_import_batch.color}` }
                          : undefined
                      }
                    >
                      {column.key === "transaction_date" && formatDate(row.transaction_date)}
                      {column.key === "period" && (
                        <span className="explorer-period-badge">{row.period}</span>
                      )}
                      {column.key === "pic_name" && (row.pic_name || "-")}
                      {column.key === "department" && (row.department?.name || "-")}
                      {column.key === "account" && (row.account?.code || "-")}
                      {column.key === "description" && (
                        <>
                          {row.record_type === "opening_balance" && (
                            <span className="explorer-opening-tag">Saldo Awal</span>
                          )}
                          {row.description || "-"}
                        </>
                      )}
                      {column.key === "reference_no" && (row.reference_no || "-")}
                      {column.key === "debit" && formatMoney(row.debit)}
                      {column.key === "credit" && formatMoney(row.credit)}
                      {column.key === "reported_balance" && formatMoney(row.reported_balance)}
                      {column.key === "depo_cabang" && (row.depo_cabang || "-")}
                      {column.key === "asal_kop" && (row.asal_kop || "-")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!error && !loading && rows.length > 0 && (
        <div className="explorer-paging">
          <span aria-live="polite">
            Halaman {currentPage} dari {totalPages}
          </span>
          <div className="d-flex gap-2">
            <button
              className="btn btn-sm explorer-page-btn"
              disabled={currentPage <= 1}
              onClick={() => onPage(currentPage - 1)}
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              className="btn btn-sm explorer-page-btn"
              disabled={currentPage >= totalPages}
              onClick={() => onPage(currentPage + 1)}
              aria-label="Halaman berikutnya"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
