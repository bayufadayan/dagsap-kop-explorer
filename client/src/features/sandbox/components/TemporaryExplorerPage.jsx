import "./TemporaryExplorerPage.css";

import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Grid2X2,
  LogIn,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
  Trash2,
  Upload,
} from "lucide-react";
import { useMemo, useState } from "react";

import ExplorerChart from "../../charts/components/ExplorerChart";
import ExplorerPivot from "../../pivot/components/ExplorerPivot";
import {
  buildTemporaryChart,
  buildTemporaryPivot,
  getTemporaryPivotDetails,
} from "../helper/temporaryAnalysis.js";
import { exploreTemporaryRows, formatTemporaryMoney } from "../helper/temporaryExplorer.js";
import { downloadTemporaryExcel } from "../helper/temporaryExport.js";

export default function TemporaryExplorerPage({
  data,
  onBack,
  onChangeFile,
  onLogin,
  onWorkspace,
}) {
  const [viewMode, setViewMode] = useState("table");
  const [chartDimension, setChartDimension] = useState("month");
  const [chartMetric, setChartMetric] = useState("compare");
  const [pivotRowDimension, setPivotRowDimension] = useState("date");
  const [pivotColumnDimension, setPivotColumnDimension] = useState("none");
  const [pivotMetric, setPivotMetric] = useState("total_credit");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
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
    sort: "row",
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [showFilters, setShowFilters] = useState(false);
  const [showColumns, setShowColumns] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);
  const columnOptions = [
    { key: "row_number", label: "Baris" },
    { key: "transaction_date", label: "Tanggal" },
    { key: "period", label: "Periode" },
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
  const [visibleColumns, setVisibleColumns] = useState(columnOptions.map((column) => column.key));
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
  const results = useMemo(
    () => exploreTemporaryRows(data.rows, filters, page, pageSize),
    [data.rows, filters, page, pageSize],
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
  const hasFile = Boolean(data.fileName);

  async function exportExcel() {
    setExporting(true);
    setExportError("");
    try {
      await downloadTemporaryExcel(
        results.filteredRows,
        columnOptions.filter((column) => visibleColumns.includes(column.key)),
      );
    } catch {
      setExportError("Export Excel gagal. Silakan coba lagi.");
    } finally {
      setExporting(false);
    }
  }

  function drillInto(selection) {
    setFilters((previous) => ({ ...previous, ...selection }));
    setPage(1);
    setViewMode("table");
  }
  const choices = (key) =>
    [...new Set(data.rows.map((row) => row[key]).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "id"),
    );
  const yearChoices = [
    ...new Set(
      data.rows
        .map((row) => String(row.transaction_date || "").slice(0, 4))
        .filter((value) => /^\d{4}$/.test(value)),
    ),
  ].sort();
  const monthChoices = [
    ...new Set(
      data.rows
        .map((row) => String(row.transaction_date || "").slice(5, 7))
        .filter((value) => /^\d{2}$/.test(value)),
    ),
  ].sort();

  function changeFilter(key, value) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPage(1);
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
      sort: "row",
    });
    setPage(1);
  }

  return (
    <main className="kop-temporary-page">
      <header className="kop-temporary-topbar">
        <div className="kop-temporary-brand">
          <span className="kop-temporary-logo">K</span>
          <span>
            KOP <span>Explorer</span>
          </span>
          <span className="kop-temporary-separator" />
          <span className="kop-temporary-page-label">
            <FlaskConical size={16} /> Eksplorasi Excel
          </span>
        </div>
        <div className="kop-temporary-top-actions">
          <span className="kop-temporary-private">
            <ShieldCheck size={15} /> Lokal di browser
          </span>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-2"
            onClick={onLogin || onWorkspace || onBack}
          >
            {onLogin ? <LogIn size={16} /> : <ArrowLeft size={16} />}
            {onLogin ? "Login" : onWorkspace ? "Ruang kerja" : "Kembali ke Data Explorer"}
          </button>
        </div>
      </header>
      <div className="kop-temporary-content">
        <div className="kop-temporary-heading">
          <div>
            <div className="kop-temporary-eyebrow">Kas Operasional Pusat</div>
            <h1>
              Data <span>Explorer</span>
            </h1>
            <p>Buka Excel dan jelajahi data langsung di browser.</p>
            {hasFile && (
              <p>
                <FileSpreadsheet size={15} /> <strong>{data.fileName}</strong>{" "}
                <span>
                  · Sheet {data.sheetName} · Laporan {months[data.month - 1]} {data.year}
                </span>
              </p>
            )}
          </div>
          <div className="kop-temporary-heading-actions">
            <button
              type="button"
              className="btn btn-outline-success btn-sm d-flex align-items-center gap-2"
              onClick={onChangeFile}
            >
              <Upload size={16} /> {hasFile ? "Ganti File" : "Buka Excel"}
            </button>
            <button
              type="button"
              className="btn btn-outline-success btn-sm d-flex align-items-center gap-2"
              onClick={exportExcel}
              disabled={!results.total || exporting}
            >
              <Download size={16} /> {exporting ? "Menyiapkan..." : "Export Excel"}
            </button>
            {hasFile && (
              <button
                type="button"
                className="btn btn-outline-danger btn-sm d-flex align-items-center gap-2"
                onClick={onBack}
              >
                <Trash2 size={16} /> Buang Data
              </button>
            )}
          </div>
        </div>
        <div className="kop-temporary-notice">
          <ShieldCheck size={21} />
          <div>
            <strong>Data sementara</strong>
            <p>
              File diproses di browser. Data tidak disimpan ke database dan hilang saat halaman
              ditutup atau dimuat ulang.
            </p>
            {onLogin ? (
              <button type="button" onClick={onLogin}>
                Login untuk menyimpan ke database
              </button>
            ) : onWorkspace ? (
              <button type="button" onClick={onWorkspace}>
                Buka ruang kerja untuk import dan konfirmasi penyimpanan
              </button>
            ) : null}
          </div>
        </div>
        {exportError && (
          <div className="alert alert-danger" role="alert">
            {exportError}
          </div>
        )}
        {(data.partial || data.warnings?.length > 0) && (
          <div className="kop-temporary-notices">
            {data.partial && (
              <p>
                <AlertTriangle size={15} /> File melebihi batas pembacaan 20.000 baris. Semua jumlah
                di halaman ini hanya dari baris yang berhasil dibaca.
              </p>
            )}
            {data.warnings?.map((warning, index) => (
              <p key={index}>
                <AlertTriangle size={15} /> {warning}
              </p>
            ))}
          </div>
        )}
        <nav className="kop-temporary-tabs" aria-label="Tampilan data sementara">
          {[
            { key: "table", label: "Tabel", icon: Table2 },
            { key: "chart", label: "Grafik", icon: BarChart3 },
            { key: "pivot", label: "Pivot", icon: Grid2X2 },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              aria-pressed={viewMode === key}
              onClick={() => setViewMode(key)}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>
        <section className="kop-temporary-controls" aria-label="Filter data Excel">
          <div className="kop-temporary-control-head">
            <label className="kop-temporary-search">
              <Search size={18} />
              <input
                type="search"
                placeholder="Cari keterangan, PIC, akun, referensi..."
                aria-label="Cari data Excel sementara"
                value={filters.q}
                onChange={(event) => changeFilter("q", event.target.value)}
              />
            </label>
            <div className="kop-temporary-control-buttons">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-2"
                onClick={() => setShowFilters((current) => !current)}
                aria-expanded={showFilters}
              >
                <SlidersHorizontal size={16} /> Filter
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-2"
                onClick={resetFilters}
              >
                <RotateCcw size={15} /> Reset
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-2"
                onClick={() => setShowColumns((current) => !current)}
                aria-expanded={showColumns}
              >
                <Columns3 size={16} /> Kolom ({visibleColumns.length})
              </button>
            </div>
          </div>
          {showFilters && (
            <div className="kop-temporary-filter-grid">
              <label>
                Tahun tanggal
                <select
                  value={filters.year}
                  onChange={(event) => changeFilter("year", event.target.value)}
                >
                  <option value="">Semua tahun</option>
                  {yearChoices.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Bulan tanggal
                <select
                  value={filters.month}
                  onChange={(event) => changeFilter("month", event.target.value)}
                >
                  <option value="">Semua bulan</option>
                  {monthChoices.map((value) => (
                    <option key={value} value={value}>
                      {months[Number(value) - 1]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Periode
                <select
                  value={filters.period}
                  onChange={(event) => changeFilter("period", event.target.value)}
                >
                  <option value="">Semua periode</option>
                  {choices("period").map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Departemen
                <select
                  value={filters.department}
                  onChange={(event) => changeFilter("department", event.target.value)}
                >
                  <option value="">Semua departemen</option>
                  {choices("department_name").map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                PIC
                <select
                  value={filters.pic}
                  onChange={(event) => changeFilter("pic", event.target.value)}
                >
                  <option value="">Semua PIC</option>
                  {choices("pic_name").map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                No Akun
                <select
                  value={filters.account}
                  onChange={(event) => changeFilter("account", event.target.value)}
                >
                  <option value="">Semua akun</option>
                  {choices("account_code").map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Jenis
                <select
                  value={filters.record_type}
                  onChange={(event) => changeFilter("record_type", event.target.value)}
                >
                  <option value="">Semua jenis</option>
                  <option value="transaction">Transaksi</option>
                  <option value="opening_balance">Saldo awal</option>
                </select>
              </label>
              <label>
                Status
                <select
                  value={filters.validity}
                  onChange={(event) => changeFilter("validity", event.target.value)}
                >
                  <option value="">Semua status</option>
                  <option value="valid">Valid format</option>
                  <option value="invalid">Bermasalah</option>
                </select>
              </label>
              <label>
                Urutan
                <select
                  value={filters.sort}
                  onChange={(event) => changeFilter("sort", event.target.value)}
                >
                  <option value="row">Urutan asli Excel</option>
                  <option value="date_asc">Tanggal terlama</option>
                  <option value="date_desc">Tanggal terbaru</option>
                  <option value="debit_desc">Debet terbesar</option>
                  <option value="credit_desc">Kredit terbesar</option>
                </select>
              </label>
            </div>
          )}
          {showColumns && (
            <div className="kop-temporary-column-picker">
              <div>
                <strong>Kolom yang ditampilkan</strong>
                <span>Minimal satu kolom harus aktif</span>
              </div>
              <div className="kop-temporary-column-grid">
                {columnOptions.map((column) => (
                  <label key={column.key}>
                    <input
                      type="checkbox"
                      checked={visibleColumns.includes(column.key)}
                      disabled={visibleColumns.length === 1 && visibleColumns.includes(column.key)}
                      onChange={(event) =>
                        setVisibleColumns((current) =>
                          event.target.checked
                            ? [...current, column.key]
                            : current.filter((key) => key !== column.key),
                        )
                      }
                    />
                    {column.label}
                  </label>
                ))}
              </div>
            </div>
          )}
          {Object.keys(filters).some((key) => key.startsWith("local_")) && (
            <p className="kop-temporary-selection">
              Filter dari Grafik/Pivot aktif. Gunakan Reset untuk melihat seluruh data kembali.
            </p>
          )}
        </section>
        <div className="kop-temporary-stats">
          {[
            { label: "Mutasi Bersih", value: formatTemporaryMoney(results.summary.net) },
            { label: "Total Debet", value: formatTemporaryMoney(results.summary.debit) },
            { label: "Total Kredit", value: formatTemporaryMoney(results.summary.credit) },
            { label: "Transaksi valid", value: results.summary.transactions },
          ].map((metric) => (
            <div key={metric.label}>
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
            </div>
          ))}
        </div>
        <p className="kop-temporary-selection">
          {results.total} baris terfilter · {results.summary.opening} saldo awal ·{" "}
          {results.summary.invalid} baris bermasalah
        </p>
        <div className="kop-temporary-explainer">
          <AlertTriangle size={15} /> Ringkasan hanya menjumlahkan{" "}
          <strong>transaksi dengan format valid</strong> yang cocok dengan filter, tanpa saldo awal.
          Ini bukan rekonsiliasi resmi atau saldo akhir.
        </div>
        {!hasFile && (
          <section className="kop-temporary-empty">
            <FileSpreadsheet size={32} />
            <h2>Mulai dari file Excel kamu</h2>
            <p>
              Buka file .xlsx untuk mencari transaksi, membaca grafik, membuat pivot, dan mengunduh
              hasil filter.
            </p>
            <button type="button" className="btn btn-kop" onClick={onChangeFile}>
              <Upload size={17} /> Buka Excel
            </button>
          </section>
        )}
        {hasFile && viewMode === "chart" && (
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
        {hasFile && viewMode === "pivot" && (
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
        {hasFile && viewMode === "table" && (
          <section className="kop-temporary-results" aria-label="Tabel data Excel sementara">
            <div className="kop-temporary-table-heading">
              <div>
                <h2>Data Excel</h2>
                <p>
                  {results.total} dari {data.rows.length} baris · klik baris untuk melihat detail
                </p>
              </div>
              <label>
                Baris per halaman{" "}
                <select
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(1);
                  }}
                >
                  {[25, 50, 100].map((number) => (
                    <option key={number} value={number}>
                      {number}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div
              className="kop-temporary-table-scroll"
              tabIndex={0}
              aria-label="Tabel Excel dapat digulir horizontal"
            >
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    {columnOptions
                      .filter((column) => visibleColumns.includes(column.key))
                      .map((column) => (
                        <th
                          key={column.key}
                          scope="col"
                          className={
                            ["debit", "credit", "reported_balance"].includes(column.key)
                              ? "kop-temporary-money"
                              : ""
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
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setSelectedRow(row);
                        }
                      }}
                      onClick={() => setSelectedRow(row)}
                      className={
                        row.record_type === "opening_balance" ? "kop-temporary-opening" : ""
                      }
                      title="Lihat detail baris"
                    >
                      {columnOptions
                        .filter((column) => visibleColumns.includes(column.key))
                        .map((column) => (
                          <td
                            key={column.key}
                            className={`${["debit", "credit", "reported_balance"].includes(column.key) ? "kop-temporary-money" : ""} ${column.key === "description" ? "kop-temporary-description" : ""}`}
                            title={column.key === "description" ? row.description : undefined}
                          >
                            {column.key === "issues" ? (
                              row.issues.length ? (
                                <span className="kop-sandbox-invalid">
                                  <AlertTriangle size={14} /> {row.issues[0]}
                                </span>
                              ) : (
                                <span className="kop-sandbox-valid">
                                  <CheckCircle2 size={14} /> Valid
                                </span>
                              )
                            ) : ["debit", "credit", "reported_balance"].includes(column.key) ? (
                              row[column.key] === null ? (
                                "-"
                              ) : (
                                formatTemporaryMoney(row[column.key])
                              )
                            ) : column.key === "row_number" ? (
                              row.row_number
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
            <div className="kop-temporary-pagination">
              <span>
                Halaman {results.page} dari {results.pages}
              </span>
              <div>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  disabled={results.page <= 1}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                >
                  <ChevronLeft size={16} /> Sebelumnya
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  disabled={results.page >= results.pages}
                  onClick={() => setPage((value) => Math.min(results.pages, value + 1))}
                >
                  Berikutnya <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </section>
        )}
        <div className="kop-temporary-bottom-note">
          <ShieldCheck size={14} /> Data Excel tetap lokal di browser. Penyimpanan database
          memerlukan login dan konfirmasi import.
        </div>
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
                      {["debit", "credit", "reported_balance"].includes(column.key)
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
