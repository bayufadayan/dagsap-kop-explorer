import "./TemporaryExplorerPage.css";

import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Columns3,
  Download,
  FileSpreadsheet,
  Grid2X2,
  LayoutGrid,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import ExplorerChart from "../../charts/components/ExplorerChart";
import ExplorerSummary from "../../explorer/components/ExplorerSummary";
import { downloadTemplateExcel } from "../../export/helper/downloadTemplateExcel";
import ExplorerColumnPicker from "../../home/ExplorerColumnPicker";
import ExplorerEmptyState from "../../home/ExplorerEmptyState";
import FloatingToolbar from "../../home/FloatingToolbar";
import ExplorerPivot from "../../pivot/components/ExplorerPivot";
import {
  buildTemporaryChart,
  buildTemporaryPivot,
  getTemporaryPivotDetails,
} from "../helper/temporaryAnalysis.js";
import { exploreTemporaryRows, formatTemporaryMoney } from "../helper/temporaryExplorer.js";
import { downloadTemporaryExcel } from "../helper/temporaryExport.js";
import TemporaryFilters from "./TemporaryFilters";

const columnOptions = [
  { key: "row_number", label: "Baris" },
  { key: "transaction_date", label: "Tanggal" },
  { key: "period", label: "Periode" },
  { key: "depo_cabang", label: "Depo/Cabang" },
  { key: "pic_name", label: "PIC" },
  { key: "department_name", label: "Departemen" },
  { key: "account_code", label: "No Akun" },
  { key: "account_name", label: "Nama Akun" },
  { key: "description", label: "Keterangan" },
  { key: "reference_no", label: "Reference No." },
  { key: "debit", label: "Debet" },
  { key: "credit", label: "Kredit" },
  { key: "reported_balance", label: "Saldo Excel" },
  { key: "issues", label: "Status" },
];
const moneyColumns = ["debit", "credit", "reported_balance"];
const months = [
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

export default function TemporaryExplorerPage({
  data,
  accountName,
  onBack,
  onChangeFile,
  onLogin,
  onWorkspace,
}) {
  const [filters, setFilters] = useState({
    q: "",
    year: "",
    month: "",
    period: "",
    department: "",
    pic: "",
    account: "",
    validity: "",
    record_type: "",
    date_from: "",
    date_to: "",
    sort: "row",
  });
  const [draftSearch, setDraftSearch] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const [chartDimension, setChartDimension] = useState("month");
  const [chartMetric, setChartMetric] = useState("compare");
  const [pivotRowDimension, setPivotRowDimension] = useState("date");
  const [pivotColumnDimension, setPivotColumnDimension] = useState("none");
  const [pivotMetric, setPivotMetric] = useState("total_credit");
  const [selectedRow, setSelectedRow] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [visibleColumns, setVisibleColumns] = useState(columnOptions.map((column) => column.key));
  const tableScrollRef = useRef(null);
  const stickyHeaderTableRef = useRef(null);
  const [tableColumnWidths, setTableColumnWidths] = useState([]);
  const hasFile = Boolean(data.fileName);
  const results = useMemo(
    () => exploreTemporaryRows(data.rows, filters, 1, Math.max(data.rows.length, 1)),
    [data.rows, filters],
  );
  const chart = useMemo(
    () => (viewMode === "chart" ? buildTemporaryChart(results.filteredRows, chartDimension) : null),
    [viewMode, results.filteredRows, chartDimension],
  );
  const pivot = useMemo(
    () =>
      viewMode === "pivot"
        ? buildTemporaryPivot(results.filteredRows, pivotRowDimension, pivotColumnDimension)
        : null,
    [viewMode, results.filteredRows, pivotRowDimension, pivotColumnDimension],
  );
  const activeFilterCount = Object.entries(filters).filter(
    ([key, value]) => key !== "sort" && value !== "",
  ).length;
  const columns = useMemo(
    () => columnOptions.filter((column) => visibleColumns.includes(column.key)),
    [visibleColumns],
  );
  const measuredTableWidth = tableColumnWidths.reduce(
    (width, columnWidth) => width + columnWidth,
    0,
  );
  const tableWidth = Math.max(1250, measuredTableWidth);
  const tableWidths = tableColumnWidths.map((width, index) =>
    index === tableColumnWidths.length - 1 ? width + tableWidth - measuredTableWidth : width,
  );
  const hasStickyHeader = columns.length > 0 && tableColumnWidths.length === columns.length;

  useEffect(() => {
    function measureColumns() {
      const headers = tableScrollRef.current?.querySelectorAll("thead th");
      if (!headers?.length) {
        setTableColumnWidths([]);
        return;
      }
      setTableColumnWidths(
        Array.from(headers, (header) => Math.ceil(header.getBoundingClientRect().width)),
      );
    }

    measureColumns();
    window.addEventListener("resize", measureColumns);
    return () => window.removeEventListener("resize", measureColumns);
  }, [columns, data.rows]);

  useEffect(() => {
    if (stickyHeaderTableRef.current) {
      const scrollLeft = tableScrollRef.current?.scrollLeft || 0;
      stickyHeaderTableRef.current.style.transform = `translateX(-${scrollLeft}px)`;
    }
  }, [tableColumnWidths]);

  function syncStickyHeader(event) {
    if (stickyHeaderTableRef.current) {
      stickyHeaderTableRef.current.style.transform = `translateX(-${event.currentTarget.scrollLeft}px)`;
    }
  }

  function changeFilter(key, value) {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
      ...(key === "date_from" && previous.date_to && value > previous.date_to
        ? { date_to: "" }
        : {}),
    }));
  }

  function resetFilters() {
    setFilters({
      q: "",
      year: "",
      month: "",
      period: "",
      department: "",
      pic: "",
      account: "",
      validity: "",
      record_type: "",
      date_from: "",
      date_to: "",
      sort: "row",
    });
    setDraftSearch("");
  }

  function drillInto(selection) {
    setFilters((previous) => ({ ...previous, ...selection }));
    setViewMode("table");
  }

  async function exportExcel() {
    setExporting(true);
    setExportError("");
    try {
      await downloadTemporaryExcel(results.filteredRows, columns);
    } catch {
      setExportError("Export Excel gagal. Silakan coba lagi.");
    } finally {
      setExporting(false);
    }
  }

  const tools = [
    {
      key: "data",
      label: "Data Excel",
      icon: Plus,
      closeOnAction: true,
      panel: (
        <div className="floating-menu">
          <button type="button" onClick={onChangeFile}>
            <Upload size={18} />
            {hasFile ? "Ganti File" : "Buka Excel"}
          </button>
          {hasFile && (
            <button type="button" onClick={onBack}>
              <Trash2 size={18} /> Buang Data
            </button>
          )}
        </div>
      ),
    },
    {
      key: "period",
      label: "Periode data",
      icon: CalendarDays,
      wide: true,
      disabled: !hasFile,
      panel: (
        <TemporaryFilters
          rows={data.rows}
          filters={filters}
          onChange={changeFilter}
          onReset={resetFilters}
          section="period"
        />
      ),
    },
    {
      key: "filters",
      label: "Filter data",
      icon: SlidersHorizontal,
      wide: true,
      disabled: !hasFile,
      active: activeFilterCount > 0,
      count: activeFilterCount,
      panel: (
        <TemporaryFilters
          rows={data.rows}
          filters={filters}
          onChange={changeFilter}
          onReset={resetFilters}
          section="filters"
        />
      ),
    },
    {
      key: "columns",
      label: "Kolom",
      icon: Columns3,
      disabled: !hasFile,
      panel: (
        <ExplorerColumnPicker
          columns={columnOptions}
          selected={visibleColumns}
          onChange={setVisibleColumns}
        />
      ),
    },
    {
      key: "view",
      label: "Tampilan data",
      icon: LayoutGrid,
      disabled: !hasFile,
      closeOnAction: true,
      panel: (
        <nav className="floating-menu" aria-label="Tampilan data sementara">
          {[
            { key: "table", label: "Tabel", icon: Table2 },
            { key: "chart", label: "Grafik", icon: BarChart3 },
            { key: "pivot", label: "Pivot", icon: Grid2X2 },
          ].map(({ key, label, icon: Icon }) => (
            <button
              type="button"
              key={key}
              aria-pressed={viewMode === key}
              onClick={() => setViewMode(key)}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>
      ),
    },
    {
      key: "export",
      label: "Unduh Excel",
      icon: Download,
      disabled: exporting,
      closeOnAction: true,
      panel: (
        <div className="floating-menu">
          <button
            type="button"
            onClick={async () => {
              setExportError("");
              try {
                await downloadTemplateExcel();
              } catch {
                setExportError("Template Excel gagal diunduh. Silakan coba lagi.");
              }
            }}
          >
            <Download size={18} /> Download Template Excel
          </button>
          <button type="button" disabled={!results.total || exporting} onClick={exportExcel}>
            <Download size={18} /> Export Excel
          </button>
        </div>
      ),
    },
  ];

  return (
    <main className="workspace-canvas">
      <FloatingToolbar
        tools={tools}
        accountLabel={onLogin ? "Login" : "Akun dan ruang kerja"}
        accountName={accountName}
        onAccount={onLogin || (!onWorkspace ? onBack : undefined)}
        accountPanel={
          onWorkspace ? (
            <div className="floating-menu">
              <strong>Eksplorasi sementara</strong>
              <button type="button" onClick={onWorkspace}>
                <ArrowLeft size={18} /> Ruang kerja
              </button>
            </div>
          ) : undefined
        }
      />
      <div className="workspace-content">
        {exportError && (
          <div className="alert alert-danger" role="alert">
            {exportError}
          </div>
        )}
        {!hasFile ? (
          <ExplorerEmptyState
            onImport={onChangeFile}
            source="Mode sementara · Data belum disimpan ke database"
          />
        ) : (
          <>
            <div className="workspace-context">
              <div>
                <h1 className="workspace-title">
                  <FileSpreadsheet size={19} /> {data.fileName}
                </h1>
                <p>
                  Sheet {data.sheetName} · Laporan {months[data.month - 1]} {data.year}
                </p>
              </div>
              <span className="workspace-source">
                <ShieldCheck size={16} /> Data sementara
              </span>
            </div>
            <form
              className="workspace-search"
              onSubmit={(event) => {
                event.preventDefault();
                changeFilter("q", draftSearch.trim());
              }}
            >
              <Search size={18} />
              <input
                type="search"
                aria-label="Cari data Excel sementara"
                placeholder="Cari keterangan, PIC, akun, atau referensi..."
                value={draftSearch}
                onChange={(event) => setDraftSearch(event.target.value)}
              />
              <button type="submit" className="btn btn-kop">
                Cari
              </button>
            </form>
            {(data.partial || data.warnings?.length > 0) && (
              <div className="kop-temporary-notices">
                {data.partial && (
                  <p>
                    <AlertTriangle size={15} />
                    File melebihi batas 20.000 baris. Jumlah hanya dari baris yang berhasil dibaca.
                  </p>
                )}
                {data.warnings?.map((warning, index) => (
                  <p key={index}>
                    <AlertTriangle size={15} />
                    {warning}
                  </p>
                ))}
              </div>
            )}
            <ExplorerSummary
              primaryLabel="Saldo akhir"
              primaryValue={
                results.balanceSummary.calculated_ending_balance ??
                data.footerSummary?.reported_balance ??
                results.balanceSummary.ending_balance
              }
              balanceSummary={{
                ...results.balanceSummary,
                ending_balance:
                  data.footerSummary?.reported_balance ?? results.balanceSummary.ending_balance,
              }}
              summary={{
                transaction_count: results.summary.transactions,
                total_debit: results.summary.debit,
                total_credit: results.summary.credit,
                net_movement: results.summary.net,
              }}
            />
            {data.footerSummary && (
              <p className="kop-temporary-selection">
                Rekap Excel: debet{" "}
                {data.footerSummary.debit === null
                  ? "tidak tersedia"
                  : formatTemporaryMoney(data.footerSummary.debit)}
                {" · "}kredit{" "}
                {data.footerSummary.credit === null
                  ? "tidak tersedia"
                  : formatTemporaryMoney(data.footerSummary.credit)}
              </p>
            )}
            <p className="kop-temporary-selection">
              {results.total} baris terfilter · {results.summary.opening} saldo awal ·{" "}
              {results.summary.invalid} baris bermasalah
            </p>
            {Object.keys(filters).some((key) => key.startsWith("local_")) && (
              <p className="kop-temporary-selection">
                Filter dari Grafik/Pivot aktif. Gunakan Reset semua filter untuk melihat seluruh
                data.
              </p>
            )}
            <div className="kop-temporary-explainer">
              <AlertTriangle size={15} /> Mutasi hanya menjumlahkan transaksi valid. Saldo awal dan
              saldo akhir Excel ditampilkan terpisah, tidak ditambahkan ke mutasi.
            </div>
            {viewMode === "chart" && (
              <ExplorerChart
                data={chart}
                dimension={chartDimension}
                metric={chartMetric}
                onDimensionChange={setChartDimension}
                onMetricChange={setChartMetric}
                onDrilldown={drillInto}
                local
              />
            )}
            {viewMode === "pivot" && (
              <ExplorerPivot
                filters={filters}
                data={pivot}
                error={pivot?.error}
                onRetry={() => {
                  setPivotRowDimension("date");
                  setPivotColumnDimension("none");
                }}
                rowDimension={pivotRowDimension}
                columnDimension={pivotColumnDimension}
                metric={pivotMetric}
                onRowChange={(value) => {
                  setPivotRowDimension(value);
                  if (value === pivotColumnDimension) setPivotColumnDimension("none");
                }}
                onColumnChange={setPivotColumnDimension}
                onMetricChange={setPivotMetric}
                onDrilldown={drillInto}
                getLocalDetails={(params) => getTemporaryPivotDetails(results.filteredRows, params)}
              />
            )}
            {viewMode === "table" && (
              <section className="kop-temporary-results" aria-label="Tabel data Excel sementara">
                <div className="kop-temporary-table-heading">
                  <div>
                    <h2>Daftar transaksi</h2>
                    <p>
                      {results.total} dari {data.rows.length} baris · klik baris untuk melihat
                      detail
                    </p>
                  </div>
                </div>
                {hasStickyHeader && (
                  <div className="kop-temporary-table-sticky-head" aria-hidden="true">
                    <table
                      ref={stickyHeaderTableRef}
                      className="table table-hover align-middle mb-0"
                      style={{ width: tableWidth, minWidth: tableWidth }}
                    >
                      <colgroup>
                        {tableWidths.map((width, index) => (
                          <col key={columns[index].key} style={{ width }} />
                        ))}
                      </colgroup>
                      <thead>
                        <tr>
                          {columns.map((column) => (
                            <th
                              key={column.key}
                              scope="col"
                              className={
                                moneyColumns.includes(column.key) ? "kop-temporary-money" : ""
                              }
                            >
                              {column.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                    </table>
                  </div>
                )}
                <div
                  ref={tableScrollRef}
                  className="kop-temporary-table-scroll"
                  tabIndex={0}
                  aria-label="Tabel Excel dapat digulir horizontal"
                  onScroll={syncStickyHeader}
                  data-sticky-head={hasStickyHeader}
                >
                  <table
                    className="table table-hover align-middle mb-0"
                    style={tableWidth ? { width: tableWidth, minWidth: tableWidth } : undefined}
                  >
                    {tableWidths.length > 0 && (
                      <colgroup>
                        {tableWidths.map((width, index) => (
                          <col key={columns[index].key} style={{ width }} />
                        ))}
                      </colgroup>
                    )}
                    <thead>
                      <tr>
                        {columns.map((column) => (
                          <th
                            key={column.key}
                            scope="col"
                            className={
                              moneyColumns.includes(column.key) ? "kop-temporary-money" : ""
                            }
                          >
                            {column.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {results.rows.map((row) => (
                        <tr
                          key={row.row_number}
                          tabIndex={0}
                          aria-label={`Lihat detail baris ${row.row_number}`}
                          onClick={() => setSelectedRow(row)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelectedRow(row);
                            }
                          }}
                          className={
                            row.record_type === "opening_balance" ? "kop-temporary-opening" : ""
                          }
                        >
                          {columns.map((column) => (
                            <td
                              key={column.key}
                              className={`${moneyColumns.includes(column.key) ? "kop-temporary-money" : ""} ${column.key === "description" ? "kop-temporary-description" : ""}`}
                              title={column.key === "description" ? row.description : undefined}
                            >
                              {column.key === "issues" ? (
                                row.issues.length ? (
                                  <span className="kop-sandbox-invalid">
                                    <AlertTriangle size={14} />
                                    {row.issues[0]}
                                  </span>
                                ) : (
                                  <span className="kop-sandbox-valid">
                                    <CheckCircle2 size={14} /> Valid
                                  </span>
                                )
                              ) : moneyColumns.includes(column.key) ? (
                                row[column.key] === null ? (
                                  "-"
                                ) : (
                                  formatTemporaryMoney(row[column.key])
                                )
                              ) : (
                                row[column.key] || "-"
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                      {!results.rows.length && (
                        <tr>
                          <td
                            colSpan={visibleColumns.length}
                            className="text-center py-5 text-secondary"
                          >
                            Tidak ada data yang cocok dengan filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
            <div className="kop-temporary-bottom-note">
              <ShieldCheck size={14} /> File diproses di browser. Penyimpanan database memerlukan
              login dan konfirmasi import.
            </div>
          </>
        )}
      </div>
      {selectedRow && (
        <dialog
          ref={(element) => {
            if (element && !element.open) element.showModal();
          }}
          className="kop-temporary-detail-backdrop"
          aria-label={`Detail baris ${selectedRow.row_number}`}
          onCancel={() => setSelectedRow(null)}
          onClick={() => setSelectedRow(null)}
        >
          <section className="kop-temporary-detail" onClick={(event) => event.stopPropagation()}>
            <div className="kop-temporary-detail-head">
              <div>
                <span>DETAIL FILE EXCEL</span>
                <h2>Baris {selectedRow.row_number}</h2>
              </div>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setSelectedRow(null)}
              >
                Tutup
              </button>
            </div>
            <div className="kop-temporary-detail-body">
              {columnOptions
                .filter((column) => column.key !== "issues")
                .map((column) => (
                  <div key={column.key}>
                    <span>{column.label}</span>
                    <strong>
                      {moneyColumns.includes(column.key)
                        ? selectedRow[column.key] === null
                          ? "-"
                          : formatTemporaryMoney(selectedRow[column.key])
                        : selectedRow[column.key] || "-"}
                    </strong>
                  </div>
                ))}
              <div>
                <span>Validasi format</span>
                {selectedRow.issues.length ? (
                  <ul>
                    {selectedRow.issues.map((issue) => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                ) : (
                  <strong>Valid secara format lokal</strong>
                )}
              </div>
            </div>
          </section>
        </dialog>
      )}
    </main>
  );
}
