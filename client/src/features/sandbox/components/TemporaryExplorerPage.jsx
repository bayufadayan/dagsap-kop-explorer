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
  House,
  LayoutGrid,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
  Trash2,
  Upload,
} from "lucide-react";
import { useMemo, useState } from "react";

import ExplorerChart from "../../charts/components/ExplorerChart";
import ActiveFilters from "../../explorer/components/ActiveFilters";
import ExplorerSummary from "../../explorer/components/ExplorerSummary";
import {
  clearFilterGroup,
  PERIOD_FILTERS,
  TEMPORARY_DATA_FILTERS,
  validDateRange,
} from "../../explorer/helper/filterState";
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
  { key: "depo_cabang", label: "Departemen" },
  { key: "pic_name", label: "PIC" },
  { key: "department_name", label: "Divisi" },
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
  const [dateDraft, setDateDraft] = useState({ date_from: "", date_to: "" });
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
  const [rowLimit, setRowLimit] = useState("50");
  const [page, setPage] = useState(1);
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
  const periodCount = PERIOD_FILTERS.filter((key) => Boolean(filters[key])).length;
  const dataCount = TEMPORARY_DATA_FILTERS.filter((key) => Boolean(filters[key])).length;
  const columns = useMemo(
    () => columnOptions.filter((column) => visibleColumns.includes(column.key)),
    [visibleColumns],
  );
  const limit = rowLimit === "all" ? Math.max(results.total, 1) : Number(rowLimit);
  const totalPages = Math.max(1, Math.ceil(results.total / limit));
  const currentPage = Math.min(page, totalPages);
  const visibleRows = results.filteredRows.slice((currentPage - 1) * limit, currentPage * limit);
  const filterLabels = {
    q: "Pencarian",
    year: "Tahun",
    month: "Bulan",
    period: "Periode",
    department: "Divisi",
    pic: "PIC",
    account: "Akun",
    validity: "Status",
    record_type: "Jenis record",
    date_from: "Tanggal dari",
    date_to: "Tanggal sampai",
  };
  const filterItems = Object.entries(filters)
    .filter(([key, value]) => key !== "sort" && value)
    .map(([key, value]) => ({
      key,
      label: `${filterLabels[key]}: ${key === "month" ? months[Number(value) - 1] : key === "record_type" ? (value === "transaction" ? "Transaksi" : "Saldo awal") : key === "validity" ? (value === "valid" ? "Valid format" : "Bermasalah") : value}`,
    }));

  function removeActiveFilter(key) {
    if (key === "q") setDraftSearch("");
    if (key === "date_from" || key === "date_to")
      setDateDraft({
        date_from: key === "date_from" ? "" : filters.date_from,
        date_to: key === "date_to" ? "" : filters.date_to,
      });
    changeFilter(key, "");
  }

  function changeFilter(key, value) {
    setPage(1);
    setFilters((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function changeDate(key, value) {
    const next = { ...dateDraft, [key]: value };
    setDateDraft(next);
    if (validDateRange(next)) {
      setFilters((previous) => ({ ...previous, ...next }));
      setPage(1);
    }
  }

  function resetFilters(group = "all") {
    setPage(1);
    const keys =
      group === "period"
        ? PERIOD_FILTERS
        : group === "filters"
          ? TEMPORARY_DATA_FILTERS
          : [...PERIOD_FILTERS, ...TEMPORARY_DATA_FILTERS, "q"];
    setFilters((previous) => ({
      ...clearFilterGroup(previous, keys),
      ...(group === "all" ? { sort: "row" } : {}),
    }));
    if (group !== "filters") setDateDraft({ date_from: "", date_to: "" });
    if (group === "all") setDraftSearch("");
  }

  function drillInto(selection) {
    setPage(1);
    setFilters((previous) => ({ ...previous, ...selection }));
    if (selection.date_from || selection.date_to)
      setDateDraft({
        date_from: selection.date_from || filters.date_from,
        date_to: selection.date_to || filters.date_to,
      });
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
      active: periodCount > 0,
      count: periodCount,
      panel: (
        <TemporaryFilters
          rows={data.rows}
          filters={filters}
          onChange={changeFilter}
          onReset={resetFilters}
          dateDraft={dateDraft}
          onDateChange={changeDate}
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
      active: dataCount > 0,
      count: dataCount,
      panel: (
        <TemporaryFilters
          rows={data.rows}
          filters={filters}
          onChange={changeFilter}
          onReset={resetFilters}
          dateDraft={dateDraft}
          onDateChange={changeDate}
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
        leadingAction={onWorkspace && (
          <button type="button" className="floating-home-link" onClick={onWorkspace} aria-label="Kembali ke home">
            <House size={19} />
          </button>
        )}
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
                <ShieldCheck size={16} /> Mode Sementara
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
            <ActiveFilters
              items={filterItems}
              onRemove={removeActiveFilter}
              onReset={() => resetFilters("all")}
            />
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
                  <label className="kop-temporary-row-limit">
                    Baris per halaman
                    <select
                      value={rowLimit}
                      onChange={(event) => {
                        setRowLimit(event.target.value);
                        setPage(1);
                      }}
                    >
                      <option value="50">50</option>
                      <option value="100">100</option>
                      <option value="250">250</option>
                      <option value="all">Semua</option>
                    </select>
                  </label>
                </div>
                <div
                  className="kop-temporary-table-scroll"
                  tabIndex={0}
                  aria-label="Tabel Excel dapat digulir"
                >
                  <table className="table table-hover align-middle mb-0">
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
                      {visibleRows.map((row) => (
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
                      {!visibleRows.length && (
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
                {rowLimit !== "all" && totalPages > 1 && (
                  <div className="kop-temporary-pagination" aria-label="Halaman tabel">
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      disabled={currentPage === 1}
                      onClick={() => setPage(currentPage - 1)}
                    >
                      Sebelumnya
                    </button>
                    <span>
                      Halaman {currentPage} dari {totalPages}
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      disabled={currentPage === totalPages}
                      onClick={() => setPage(currentPage + 1)}
                    >
                      Berikutnya
                    </button>
                  </div>
                )}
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
