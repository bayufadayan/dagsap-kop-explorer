import "./ExplorerHome.css";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Bookmark,
  Download,
  FileSpreadsheet,
  FlaskConical,
  LayoutGrid,
  Link2,
  LockKeyhole,
  LogOut,
  RotateCcw,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import api from "../../api/client";
import { useAuthStore } from "../../stores/useAuthStore";
import ExplorerChart from "../charts/components/ExplorerChart";
import {
  getExplorerChart,
  getExplorerOptions,
  getExplorerPivot,
  getExplorerSummary,
  getReports,
  getTransactions,
} from "../explorer/api/explorerApi";
import ExplorerDetailModal from "../explorer/components/ExplorerDetailModal";
import ExplorerFilters from "../explorer/components/ExplorerFilters";
import ExplorerSummary from "../explorer/components/ExplorerSummary";
import ExplorerTable from "../explorer/components/ExplorerTable";
import ExplorerTrashPanel from "../explorer/components/ExplorerTrashPanel";
import { getApiErrorMessage } from "../explorer/helper/explorerFormat";
import ExplorerExportModal from "../export/components/ExplorerExportModal";
import ImportInspectorModal from "../imports/components/ImportInspectorModal";
import ImportRollbackPanel from "../imports/components/ImportRollbackPanel";
import MasterSettingsPanel from "../masters/components/MasterSettingsPanel";
import ExplorerPivot from "../pivot/components/ExplorerPivot";
import TemporaryExplorerModal from "../sandbox/components/TemporaryExplorerModal";
import TemporaryExplorerPage from "../sandbox/components/TemporaryExplorerPage";
import { getShareContext } from "../shares/api/sharesApi";
import ShareLinksPanel from "../shares/components/ShareLinksPanel";
import SavedViewsPanel from "../views/components/SavedViewsPanel";
import { EXPLORER_COLUMNS } from "../views/helper/viewsColumns";

export default function ExplorerHome() {
  const user = useAuthStore((state) => state.user);
  const clear = useAuthStore((state) => state.clear);
  const queryClient = useQueryClient();
  const [loggingOut, setLoggingOut] = useState(false);
  const [filters, setFilters] = useState({
    year: "",
    month: "",
    period: "",
    department_id: "",
    account_id: "",
    date_from: "",
    date_to: "",
    record_type: "",
    q: "",
  });
  const [draftSearch, setDraftSearch] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState("table");
  const [chartDimension, setChartDimension] = useState("month");
  const [chartMetric, setChartMetric] = useState("compare");
  const [pivotRowDimension, setPivotRowDimension] = useState("date");
  const [pivotColumnDimension, setPivotColumnDimension] = useState("none");
  const [pivotMetric, setPivotMetric] = useState("total_credit");
  const [sortBy, setSortBy] = useState("transaction_date");
  const [sortOrder, setSortOrder] = useState("desc");
  const [detailId, setDetailId] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const [showRollback, setShowRollback] = useState(false);
  const [showViews, setShowViews] = useState(false);
  const [showShares, setShowShares] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showSandbox, setShowSandbox] = useState(false);
  const [temporaryData, setTemporaryData] = useState(null);
  const [shareViewId, setShareViewId] = useState("");
  const appliedShareView = useRef(false);
  const [visibleColumns, setVisibleColumns] = useState(
    EXPLORER_COLUMNS.map((column) => column.key),
  );
  const [activeViewName, setActiveViewName] = useState("");
  const canView = Boolean(user?.permissions?.includes("explorer.view"));
  const filterParams = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== ""),
  );
  const optionsParams = {
    ...(filters.year && { year: filters.year }),
    ...(filters.month && { month: filters.month }),
  };
  const shareContextQuery = useQuery({
    queryKey: ["share-context", user?.accessSessionId],
    queryFn: getShareContext,
    enabled: Boolean(user),
  });
  const reportsQuery = useQuery({
    queryKey: ["reports"],
    queryFn: () => getReports(),
    enabled: canView,
  });
  const optionsQuery = useQuery({
    queryKey: ["explorer-options", optionsParams],
    queryFn: () => getExplorerOptions(optionsParams),
    enabled: canView,
  });
  const summaryQuery = useQuery({
    queryKey: ["explorer-summary", filterParams],
    queryFn: () => getExplorerSummary(filterParams),
    enabled: canView,
  });
  const chartQuery = useQuery({
    queryKey: ["explorer-chart", filterParams, chartDimension],
    queryFn: () => getExplorerChart({ ...filterParams, dimension: chartDimension }),
    enabled: canView && viewMode === "chart",
  });
  const pivotQuery = useQuery({
    queryKey: ["explorer-pivot", filterParams, pivotRowDimension, pivotColumnDimension],
    queryFn: () =>
      getExplorerPivot({
        ...filterParams,
        row_dimension: pivotRowDimension,
        column_dimension: pivotColumnDimension,
      }),
    enabled: canView && viewMode === "pivot",
  });
  const transactionsQuery = useQuery({
    queryKey: ["transactions", filterParams, page, sortBy, sortOrder],
    queryFn: () =>
      getTransactions({ ...filterParams, page, limit: 20, sort_by: sortBy, sort_order: sortOrder }),
    enabled: canView,
  });

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await api.post("/auth/logout");
      queryClient.clear();
      clear();
    } catch {
      setLoggingOut(false);
    }
  }

  function changeFilter(name, value) {
    setFilters((previous) => {
      const next = { ...previous, [name]: value };
      if (name === "year" || name === "month") {
        next.period = "";
        next.department_id = "";
        next.account_id = "";
      }
      if (name === "year") next.month = "";
      if (name === "date_from" && next.date_to && value > next.date_to) next.date_to = "";
      return next;
    });
    setPage(1);
    setActiveViewName("");
  }

  function handleSearch(event) {
    event.preventDefault();
    changeFilter("q", draftSearch.trim());
  }

  function resetFilters() {
    setFilters({
      year: "",
      month: "",
      period: "",
      department_id: "",
      account_id: "",
      date_from: "",
      date_to: "",
      record_type: "",
      q: "",
    });
    setDraftSearch("");
    setPage(1);
    setActiveViewName("");
  }

  function handleSort(field) {
    if (sortBy === field) setSortOrder((current) => (current === "asc" ? "desc" : "asc"));
    else {
      setSortBy(field);
      setSortOrder("asc");
    }
    setPage(1);
    setActiveViewName("");
  }

  function resetAppliedView() {
    resetFilters();
    setSortBy("transaction_date");
    setSortOrder("desc");
    setVisibleColumns(EXPLORER_COLUMNS.map((column) => column.key));
    setShowAdvanced(false);
    setViewMode("table");
    setChartDimension("month");
    setChartMetric("compare");
    setPivotRowDimension("date");
    setPivotColumnDimension("none");
    setPivotMetric("total_credit");
  }

  function applySavedView(config, name) {
    setFilters({ ...config.filters });
    setDraftSearch(config.filters.q || "");
    setSortBy(config.sort_by);
    setSortOrder(config.sort_order);
    setVisibleColumns(config.columns);
    setShowAdvanced(config.show_advanced);
    setViewMode(["table", "chart", "pivot"].includes(config.mode) ? config.mode : "table");
    setChartDimension(config.chart_dimension || "month");
    setChartMetric(config.chart_metric || "compare");
    setPivotRowDimension(config.pivot_row_dimension || "date");
    setPivotColumnDimension(config.pivot_column_dimension || "none");
    setPivotMetric(config.pivot_metric || "total_credit");
    setPage(1);
    setActiveViewName(name);
  }

  function drillIntoChart(selection) {
    setFilters((previous) => {
      const next = { ...previous, ...selection };
      if (selection.date_from) {
        next.date_from =
          previous.date_from && previous.date_from > selection.date_from
            ? previous.date_from
            : selection.date_from;
        next.date_to =
          previous.date_to && previous.date_to < selection.date_to
            ? previous.date_to
            : selection.date_to;
      }
      return next;
    });
    setPage(1);
    setViewMode("table");
    setActiveViewName("");
  }

  function changePivotRow(value) {
    setPivotRowDimension(value);
    if (value === pivotColumnDimension) setPivotColumnDimension("none");
    setActiveViewName("");
  }

  function changePivotColumn(value) {
    setPivotColumnDimension(value);
    setActiveViewName("");
  }

  function changeVisibleColumns(columns) {
    setVisibleColumns(columns);
    setActiveViewName("");
  }

  useEffect(() => {
    const shared = shareContextQuery.data?.saved_view;
    if (!shared || appliedShareView.current) return;
    appliedShareView.current = true;
    applySavedView(shared.view_config, shared.name);
  }, [shareContextQuery.data]);

  function shareSavedView(viewId) {
    setShareViewId(viewId);
    setShowViews(false);
    setShowShares(true);
  }

  // The standalone explorer is an in-app page, not an overlay. Only parsed rows
  // remain in React memory; exiting or refreshing discards them.
  if (temporaryData)
    return (
      <TemporaryExplorerPage
        data={temporaryData}
        onBack={() => setTemporaryData(null)}
        onChangeFile={() => {
          setTemporaryData(null);
          setShowSandbox(true);
        }}
      />
    );

  return (
    <main className="explorer-page">
      <header className="kop-topbar">
        <div className="d-flex align-items-center gap-3">
          <div className="kop-logo">K</div>
          <div className="kop-name">
            KOP <span>Explorer</span>
          </div>
          <span className="kop-foundation-chip d-none d-sm-inline-flex">Data Explorer</span>
        </div>
        <div className="d-flex align-items-center gap-2">
          <span className="kop-username d-none d-sm-block">{user?.actorLabel || "Pengelola"}</span>
          <button
            className="btn btn-sm kop-icon-button"
            title="Logout"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Logout"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>
      <div className="explorer-content">
        <div className="explorer-heading">
          <div>
            <div className="small text-secondary mb-1">Kas Operasional Pusat</div>
            <h1>Data Explorer</h1>
            <p>Telusuri dan analisis laporan KOP dari satu tempat.</p>
            {activeViewName && (
              <div className="kop-active-view">
                <Bookmark size={13} /> View aktif: {activeViewName}{" "}
                <button
                  type="button"
                  onClick={resetAppliedView}
                  aria-label="Reset ke tampilan default"
                  title="Reset ke tampilan default"
                >
                  ×
                </button>
              </div>
            )}
          </div>
          <div className="foundation-status">
            <ShieldCheck size={15} />{" "}
            {user?.accessType === "share" ? "Akses Tautan" : "Session aktif"}
          </div>
        </div>
        {user?.accessType === "share" && (
          <div className="alert alert-info small">
            Akses penerima: {user.actorLabel}.{" "}
            {shareContextQuery.data?.saved_view
              ? `Live View: ${shareContextQuery.data.saved_view.name}. Filter tidak dapat memperluas cakupan view.`
              : "Data dibatasi sesuai izin dan cakupan tautan."}
          </div>
        )}
        {!canView ? (
          <div className="explorer-access-denied">
            Akun atau tautan ini tidak memiliki permission untuk melihat Data Explorer.
          </div>
        ) : (
          <>
            {reportsQuery.isError && (
              <div className="alert alert-danger small">
                Gagal memuat daftar laporan: {getApiErrorMessage(reportsQuery.error)}
              </div>
            )}
            <nav className="kop-workspace-nav" aria-label="Pilihan tampilan Data Explorer">
              <div className="kop-workspace-tabs" role="group" aria-label="Mode tampilan">
                <button
                  type="button"
                  className={
                    viewMode === "table" ? "kop-workspace-tab active" : "kop-workspace-tab"
                  }
                  aria-pressed={viewMode === "table"}
                  onClick={() => setViewMode("table")}
                >
                  <Table2 size={17} /> Tabel
                </button>
                <button
                  type="button"
                  className={
                    viewMode === "chart" ? "kop-workspace-tab active" : "kop-workspace-tab"
                  }
                  aria-pressed={viewMode === "chart"}
                  onClick={() => setViewMode("chart")}
                >
                  <BarChart3 size={17} /> Grafik
                </button>
                <button
                  type="button"
                  className={
                    viewMode === "pivot" ? "kop-workspace-tab active" : "kop-workspace-tab"
                  }
                  aria-pressed={viewMode === "pivot"}
                  onClick={() => setViewMode("pivot")}
                >
                  <LayoutGrid size={17} /> Pivot
                </button>
              </div>
              <span className="kop-workspace-hint">
                {viewMode === "table"
                  ? "Telusuri transaksi dan buka rinciannya"
                  : viewMode === "chart"
                    ? "Bandingkan nominal dan tren"
                    : "Kelompokkan dan periksa penggunaan kas"}
              </span>
            </nav>
            <ExplorerFilters
              filters={filters}
              draftSearch={draftSearch}
              onDraftSearch={setDraftSearch}
              onSearch={handleSearch}
              onChange={changeFilter}
              onReset={resetFilters}
              reports={reportsQuery.data || []}
              options={optionsQuery.data || { periods: [], departments: [], accounts: [] }}
              showAdvanced={showAdvanced}
              onToggleAdvanced={() => {
                setShowAdvanced(!showAdvanced);
                setActiveViewName("");
              }}
              loading={transactionsQuery.isFetching}
            />
            <ExplorerSummary summary={summaryQuery.data} loading={summaryQuery.isPending} />
            {summaryQuery.isError && (
              <div className="alert alert-warning small">
                Ringkasan belum bisa dimuat: {getApiErrorMessage(summaryQuery.error)}
              </div>
            )}
            {viewMode === "table" ? (
              <ExplorerTable
                rows={transactionsQuery.data?.rows || []}
                pagination={transactionsQuery.data?.pagination}
                loading={transactionsQuery.isPending}
                error={transactionsQuery.isError ? getApiErrorMessage(transactionsQuery.error) : ""}
                onRetry={() => transactionsQuery.refetch()}
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSort={handleSort}
                onPage={setPage}
                onDetail={setDetailId}
                hasReports={Boolean(reportsQuery.data?.length)}
                visibleColumns={visibleColumns}
              />
            ) : viewMode === "chart" ? (
              <ExplorerChart
                data={chartQuery.data}
                loading={chartQuery.isPending}
                fetching={chartQuery.isFetching}
                error={chartQuery.isError ? getApiErrorMessage(chartQuery.error) : ""}
                onRetry={() => chartQuery.refetch()}
                dimension={chartDimension}
                metric={chartMetric}
                onDimensionChange={(value) => {
                  setChartDimension(value);
                  setActiveViewName("");
                }}
                onMetricChange={(value) => {
                  setChartMetric(value);
                  setActiveViewName("");
                }}
                onDrilldown={drillIntoChart}
              />
            ) : (
              <ExplorerPivot
                filters={filterParams}
                data={pivotQuery.data}
                loading={pivotQuery.isPending}
                fetching={pivotQuery.isFetching}
                error={pivotQuery.isError ? getApiErrorMessage(pivotQuery.error) : ""}
                onRetry={() => pivotQuery.refetch()}
                rowDimension={pivotRowDimension}
                columnDimension={pivotColumnDimension}
                metric={pivotMetric}
                onRowChange={changePivotRow}
                onColumnChange={changePivotColumn}
                onMetricChange={(value) => {
                  setPivotMetric(value);
                  setActiveViewName("");
                }}
                onDrilldown={drillIntoChart}
              />
            )}
          </>
        )}
      </div>
      <nav className="kop-floating-toolbar" aria-label="Aksi Data Explorer">
        {user?.permissions?.includes("imports.create") ? (
          <button
            type="button"
            title="Periksa File Excel"
            aria-label="Buka Excel Inspector"
            onClick={() => setShowImport(true)}
          >
            <FileSpreadsheet size={19} />
          </button>
        ) : (
          <span title="Import membutuhkan permission imports.create" className="kop-tool-disabled">
            <FileSpreadsheet size={19} />
          </span>
        )}
        {user?.permissions?.includes("explorer.sandbox") ? (
          <button
            type="button"
            title="Temporary Excel Explorer — tanpa import"
            aria-label="Buka Temporary Excel Explorer"
            onClick={() => setShowSandbox(true)}
          >
            <FlaskConical size={19} />
          </button>
        ) : null}
        {user?.permissions?.includes("explorer.export") ? (
          <button
            type="button"
            title="Export hasil filter ke Excel"
            aria-label="Export Excel"
            onClick={() => setShowExport(true)}
          >
            <Download size={19} />
          </button>
        ) : null}
        {user?.permissions?.includes("transactions.restore") ? (
          <button
            type="button"
            title="Deleted Transactions"
            aria-label="Buka Deleted Transactions"
            onClick={() => setShowTrash(true)}
          >
            <Trash2 size={19} />
          </button>
        ) : null}
        {user?.permissions?.includes("imports.rollback") ? (
          <button
            type="button"
            title="Safe Rollback Import"
            aria-label="Buka Safe Rollback"
            onClick={() => setShowRollback(true)}
          >
            <RotateCcw size={19} />
          </button>
        ) : null}
        {user?.permissions?.includes("shares.manage") && user?.accessType === "user" ? (
          <button
            type="button"
            title="Kelola Share Links"
            aria-label="Buka Share Links"
            onClick={() => {
              setShareViewId("");
              setShowShares(true);
            }}
          >
            <Link2 size={19} />
          </button>
        ) : null}
        <span className="kop-toolbar-divider" aria-hidden="true" />
        <button
          type="button"
          title="Filter Data Explorer"
          aria-label="Tampilkan atau sembunyikan filter lanjutan"
          aria-expanded={showAdvanced}
          onClick={() => {
            setShowAdvanced(!showAdvanced);
            setActiveViewName("");
          }}
        >
          <SlidersHorizontal size={19} />
        </button>
        {user?.permissions?.includes("views.manage") ? (
          <button
            type="button"
            title="Saved Views & Kolom"
            aria-label="Buka Saved Views"
            onClick={() => setShowViews(true)}
          >
            <Bookmark size={19} />
          </button>
        ) : null}
        {user?.permissions?.includes("masters.manage") ? (
          <button
            type="button"
            title="Pengaturan Master Data"
            aria-label="Buka pengaturan Master Data"
            onClick={() => setShowSettings(true)}
          >
            <Settings2 size={19} />
          </button>
        ) : (
          <span title="Settings memerlukan permission masters.manage" className="kop-tool-disabled">
            <Settings2 size={19} />
          </span>
        )}
      </nav>
      <footer className="kop-footnote">
        <LockKeyhole size={13} /> Data langsung dari MySQL · KOP Explorer
      </footer>
      {detailId && (
        <ExplorerDetailModal transactionId={detailId} onClose={() => setDetailId(null)} />
      )}
      {showSettings && <MasterSettingsPanel onClose={() => setShowSettings(false)} />}
      {showImport && <ImportInspectorModal onClose={() => setShowImport(false)} />}
      {showSandbox && (
        <TemporaryExplorerModal
          onClose={() => setShowSandbox(false)}
          onView={(data) => {
            setTemporaryData(data);
            setShowSandbox(false);
          }}
        />
      )}
      {showExport && (
        <ExplorerExportModal
          filters={filterParams}
          sortBy={sortBy}
          sortOrder={sortOrder}
          total={transactionsQuery.data?.pagination?.total}
          onClose={() => setShowExport(false)}
        />
      )}
      {showTrash && <ExplorerTrashPanel onClose={() => setShowTrash(false)} />}
      {showRollback && <ImportRollbackPanel onClose={() => setShowRollback(false)} />}
      {showShares && (
        <ShareLinksPanel
          defaultViewId={shareViewId}
          canManageViews={Boolean(user?.permissions?.includes("views.manage"))}
          onClose={() => setShowShares(false)}
        />
      )}
      {showViews && (
        <SavedViewsPanel
          filters={filters}
          sortBy={sortBy}
          sortOrder={sortOrder}
          showAdvanced={showAdvanced}
          viewMode={viewMode}
          chartDimension={chartDimension}
          chartMetric={chartMetric}
          pivotRowDimension={pivotRowDimension}
          pivotColumnDimension={pivotColumnDimension}
          pivotMetric={pivotMetric}
          visibleColumns={visibleColumns}
          onVisibleColumnsChange={changeVisibleColumns}
          onApply={applySavedView}
          onShare={user?.permissions?.includes("shares.manage") ? shareSavedView : null}
          onClose={() => setShowViews(false)}
        />
      )}
    </main>
  );
}
