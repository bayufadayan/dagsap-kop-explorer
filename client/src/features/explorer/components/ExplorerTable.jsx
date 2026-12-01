import "./ExplorerTable.css";

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Database,
  FileSpreadsheet,
  Info,
  LoaderCircle,
  Plus,
} from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { getTransactionOrderNotice } from "../helper/transactionOrder";
import ExplorerFilters from "./ExplorerFilters";
import ExplorerManualEntry from "./ExplorerManualEntry";
import ExplorerTransactionGrid from "./ExplorerTransactionGrid";

export default function ExplorerTable({
  rows,
  pagination,
  loading,
  error,
  onRetry,
  onSort,
  onToggleDateOrder,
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
  columnFilters,
  searchControls,
  activeFilters,
  onColumnFilter,
  onClearColumnFilters,
  filtering,
  highlightId,
  insertGaps,
  onInsert,
}) {
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [compactHeader, setCompactHeader] = useState(false);
  const [notice, setNotice] = useState("");
  const [showOrderHelp, setShowOrderHelp] = useState(false);
  const orderHelpId = useId();
  const columnStateRef = useRef(null);
  const headingRef = useRef(null);
  const previousLayoutRef = useRef(null);
  const totalPages = Math.max(pagination?.total_pages || 0, 1);
  const currentPage = pagination?.page || 1;
  const chronological = sortBy === "transaction_date";
  const descending = sortOrder === "desc";
  const orderNotice = getTransactionOrderNotice(
    rows,
    sortBy,
    sortOrder,
    visibleColumns.includes("running_balance"),
  );

  useLayoutEffect(() => {
    const heading = headingRef.current;
    if (!heading) return undefined;
    const elements = [...heading.children];
    const measure = () => {
      const parent = heading.getBoundingClientRect();
      return {
        height: parent.height,
        children: elements.map((element) => {
          const rect = element.getBoundingClientRect();
          return { left: rect.left - parent.left, top: rect.top - parent.top, width: rect.width };
        }),
      };
    };
    const previous = previousLayoutRef.current;
    const current = measure();
    const animations = [];
    if (previous && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const options = { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
      animations.push(heading.animate([{ height: `${previous.height}px` }, { height: `${current.height}px` }], options));
      elements.forEach((element, index) => {
        const before = previous.children[index];
        const after = current.children[index];
        if (!before || !after) return;
        const from = { transform: `translate(${before.left - after.left}px, ${before.top - after.top}px)` };
        const to = { transform: "translate(0, 0)" };
        if (element.classList.contains("explorer-filter-panel-inline-search")) {
          from.width = `${before.width}px`;
          to.width = `${after.width}px`;
        }
        animations.push(element.animate([from, to], options));
      });
    }
    return () => {
      previousLayoutRef.current = measure();
      animations.forEach((animation) => animation.cancel());
    };
  }, [compactHeader]);

  useEffect(() => {
    let wasScrolled = window.scrollY > 24;
    const handleScroll = () => {
      const isScrolled = window.scrollY > 24;
      if (isScrolled && !wasScrolled) setCompactHeader(true);
      if (!isScrolled && wasScrolled) setCompactHeader(false);
      wasScrolled = isScrolled;
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <section
      className={`explorer-table-panel${compactHeader ? " is-compact" : ""}`}
    >
      <div
        ref={headingRef}
        className={`explorer-table-heading${compactHeader ? " is-compact" : ""}`}
      >
        <div className="explorer-table-heading-title">
          <button
            type="button"
            className="explorer-table-collapse-button"
            aria-label={compactHeader ? "Perbesar header tabel" : "Ringkas header tabel"}
            aria-expanded={!compactHeader}
            onClick={() => setCompactHeader((current) => !current)}
          >
            {compactHeader ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
          </button>
          <div className="explorer-table-heading-copy">
            <h2>Daftar Transaksi</h2>
            <p className="explorer-table-count" aria-live="polite">
              {loading
                ? "Memuat data..."
                : `${(pagination?.total ?? 0).toLocaleString("id-ID")} Data transaksi KOP`}
            </p>
            {filtering && (
              <p className={compactHeader ? "visually-hidden" : undefined} role="status">
                Memuat hasil filter...
              </p>
            )}
          </div>
        </div>
        <div className="explorer-table-heading-actions">
          <div className="explorer-date-order">
            <button
              type="button"
              role="switch"
              aria-label="Urutan tanggal menurun"
              aria-checked={descending}
              className={`explorer-date-switch${chronological ? " is-active" : ""}`}
              onClick={() => onToggleDateOrder(descending ? "asc" : "desc")}
              disabled={loading || Boolean(error)}
            >
              <span className={!descending && chronological ? "is-selected" : undefined}>Asc</span>
              <span className="explorer-date-switch-track" aria-hidden="true">
                <span />
              </span>
              <span className={descending && chronological ? "is-selected" : undefined}>Desc</span>
            </button>
            <div
              className="explorer-order-help"
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setShowOrderHelp(true);
              }}
              onPointerLeave={(event) => {
                if (!event.currentTarget.contains(document.activeElement)) setShowOrderHelp(false);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setShowOrderHelp(false);
                  event.stopPropagation();
                }
              }}
            >
              <button
                type="button"
                className="explorer-order-help-button"
                aria-label="Penjelasan urutan tanggal"
                aria-describedby={showOrderHelp ? orderHelpId : undefined}
                onFocus={(event) => {
                  if (event.currentTarget.matches(":focus-visible")) setShowOrderHelp(true);
                }}
                onBlur={() => setShowOrderHelp(false)}
                onClick={() => setShowOrderHelp((value) => !value)}
              >
                <CircleHelp size={16} aria-hidden="true" />
              </button>
              {showOrderHelp && (
                <div id={orderHelpId} role="tooltip" className="explorer-order-tooltip">
                  <strong>Urutan tanggal</strong>
                  <span>Asc: terlama ke terbaru. Desc: terbaru ke terlama.</span>
                  <span>
                    Tanggal yang sama mengikuti urutan baris Excel; Desc membalik urutannya.
                  </span>
                  <span>
                    Sisa Saldo tetap dihitung mengikuti tanggal naik, meski tampilan diurutkan
                    ulang.
                  </span>
                  {!chronological && (
                    <span>Kolom lain sedang diurutkan. Switch kembali mengurutkan tanggal.</span>
                  )}
                </div>
              )}
            </div>
          </div>
          {Object.keys(columnFilters).length > 0 && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={onClearColumnFilters}
            >
              Hapus filter kolom
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              className="btn btn-sm btn-kop"
              aria-haspopup="dialog"
              aria-label="Tambah transaksi"
              onClick={() => {
                setNotice("");
                setShowManualEntry(true);
              }}
            >
              <Plus size={15} /> <span>Tambah transaksi</span>
            </button>
          )}
        </div>
        <ExplorerFilters {...searchControls} section="search" inlineSearch />
      </div>
      {activeFilters}
      {orderNotice && !loading && !error && (
        <p className="explorer-order-notice" role="status">
          <Info size={15} aria-hidden="true" />
          <span>{orderNotice}</span>
        </p>
      )}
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
              ["divisi", masters.departments],
              ["PIC", masters.pics],
              ["Departemen", masters.branches],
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
      ) : !rows.length && !Object.keys(columnFilters).length ? (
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
        <ExplorerTransactionGrid
          highlightId={highlightId}
          insertGaps={filtering ? [] : insertGaps}
          onInsert={onInsert}
          rows={rows}
          visibleColumns={visibleColumns}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={onSort}
          onDetail={onDetail}
          columnStateRef={columnStateRef}
          columnFilters={columnFilters}
          onColumnFilter={onColumnFilter}
        />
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
