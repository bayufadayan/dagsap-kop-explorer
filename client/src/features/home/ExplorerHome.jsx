import "./ExplorerHome.css";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Bookmark,
  BookOpen,
  CalendarDays,
  Columns3,
  Download,
  LayoutGrid,
  LogOut,
  Plus,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import api from "../../api/client";
import { useAuthStore } from "../../stores/useAuthStore";
import ExplorerChart from "../charts/components/ExplorerChart";
import {
  createTransactions,
  getExplorerChart,
  getExplorerOptions,
  getExplorerPivot,
  getExplorerSummary,
  getReports,
  getTransactionDetail,
  getTransactionPosition,
  getTransactions,
  validateManualTransactions,
} from "../explorer/api/explorerApi";
import ActiveFilters from "../explorer/components/ActiveFilters";
import ExplorerDetailModal from "../explorer/components/ExplorerDetailModal";
import ExplorerFilters from "../explorer/components/ExplorerFilters";
import ExplorerManualEntry from "../explorer/components/ExplorerManualEntry";
import ExplorerResetPanel from "../explorer/components/ExplorerResetPanel";
import ExplorerSummary from "../explorer/components/ExplorerSummary";
import ExplorerTable from "../explorer/components/ExplorerTable";
import ExplorerTrashPanel from "../explorer/components/ExplorerTrashPanel";
import { formatMonth, getApiErrorMessage } from "../explorer/helper/explorerFormat";
import {
  clearFilterGroup,
  DATA_FILTERS,
  PERIOD_FILTERS,
  validDateRange,
} from "../explorer/helper/filterState";
import { findHiddenFilters } from "../explorer/helper/savedTransactionFilters";
import { getTransactionSort } from "../explorer/helper/transactionOrder";
import ExplorerExportModal from "../export/components/ExplorerExportModal";
import { downloadTemplateExcel } from "../export/helper/downloadTemplateExcel";
import ImportInspectorModal from "../imports/components/ImportInspectorModal";
import ImportRollbackPanel from "../imports/components/ImportRollbackPanel";
import MasterSettingsPanel from "../masters/components/MasterSettingsPanel";
import ExplorerPivot from "../pivot/components/ExplorerPivot";
import TemporaryExplorerModal from "../sandbox/components/TemporaryExplorerModal";
import TemporaryExplorerPage from "../sandbox/components/TemporaryExplorerPage";
import { getShareContext } from "../shares/api/sharesApi";
import ShareLinksPanel from "../shares/components/ShareLinksPanel";
import SavedViewsPanel from "../views/components/SavedViewsPanel";
import { DEFAULT_EXPLORER_COLUMN_KEYS, EXPLORER_COLUMNS } from "../views/helper/viewsColumns";
import ExplorerColumnPicker from "./ExplorerColumnPicker";
import ExplorerCommandBar from "./ExplorerCommandBar";
import ExplorerEmptyState from "./ExplorerEmptyState";
import FloatingToolbar from "./FloatingToolbar";
import FloatingToolPanel from "./FloatingToolPanel";
import GuideOverlay from "./GuideOverlay";
import { MULTI_FILTER_KEYS, selectedValues, updateMultiFilter } from "./helper/multiSelectFilters";
import { readOriginPeriod, serializePeriodFilters, writeOriginPeriod } from "./helper/originPeriod";
import OriginPeriodSelector from "./OriginPeriodSelector";
import OriginTabs from "./OriginTabs";

export default function ExplorerHome({ onTemporary, onAccess }) {
  const user = useAuthStore((state) => state.user);
  const clear = useAuthStore((state) => state.clear);
  const queryClient = useQueryClient();
  const [loggingOut, setLoggingOut] = useState(false);
  const [filters, setFilters] = useState({
    year: "",
    month: "",
    months: [],
    period: "",
    department_id: "",
    account_id: "",
    asal_kop: "",
    depo_cabang: "",
    date_from: "",
    date_to: "",
    record_type: "",
    q: "",
  });
  const [draftSearch, setDraftSearch] = useState("");
  const [dateDraft, setDateDraft] = useState({ date_from: "", date_to: "" });
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [page, setPage] = useState(1);
  const [columnFilters, setColumnFilters] = useState({});
  const [viewMode, setViewMode] = useState("table");
  const [chartDimension, setChartDimension] = useState("month");
  const [chartMetric, setChartMetric] = useState("compare");
  const [pivotRowDimension, setPivotRowDimension] = useState("date");
  const [pivotColumnDimension, setPivotColumnDimension] = useState("none");
  const [pivotMetric, setPivotMetric] = useState("total_credit");
  const [sortBy, setSortBy] = useState("transaction_date");
  const [sortOrder, setSortOrder] = useState("asc");
  const [detailId, setDetailId] = useState(null);
  const [savedNotice, setSavedNotice] = useState(null);
  const [navigationTarget, setNavigationTarget] = useState(null);
  const [highlightId, setHighlightId] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [guideMode, setGuideMode] = useState(null);
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [insertionContext, setInsertionContext] = useState(null);
  const [showTrash, setShowTrash] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [showRollback, setShowRollback] = useState(false);
  const [showViews, setShowViews] = useState(false);
  const [showShares, setShowShares] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [showSandbox, setShowSandbox] = useState(false);
  const [temporaryData, setTemporaryData] = useState(null);
  const [shareViewId, setShareViewId] = useState("");
  const appliedShareView = useRef(false);
  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_EXPLORER_COLUMN_KEYS);
  const [activeViewName, setActiveViewName] = useState("");
  const canView = Boolean(user?.permissions?.includes("explorer.view"));
  const periodActor = user?.userId ? `user:${user.userId}` : `share:${user?.shareLinkId || user?.accessSessionId}`;
  const filterParams = serializePeriodFilters(filters);
  if (Object.keys(columnFilters).length)
    filterParams.column_filters = JSON.stringify(columnFilters);
  const navigationState = useRef(null);
  navigationState.current = JSON.stringify([filterParams, sortBy, sortOrder]);
  const navigationLocation = useRef(null);
  navigationLocation.current = JSON.stringify([page, viewMode]);
  const optionsParams = {};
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
  const singleMonth = filters.months?.length === 1 ? String(filters.months[0]) : filters.month;
  const summaryFilters = { year: filters.year, month: singleMonth, asal_kop: filters.asal_kop };
  const canShowSummary = Boolean(
    filters.year && singleMonth && filters.asal_kop && filters.asal_kop !== "__belum_diisi__",
  );
  const summaryQuery = useQuery({
    queryKey: ["explorer-summary", summaryFilters],
    queryFn: () => getExplorerSummary(summaryFilters),
    enabled: canView && canShowSummary,
  });
  const sourceFiles = summaryQuery.data?.source_files || [];
  const selectedPeriod = canShowSummary
    ? new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(
        new Date(Number(filters.year), Number(singleMonth) - 1, 1),
      )
    : "";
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
      getTransactions({ ...filterParams, page, limit: 50, sort_by: sortBy, sort_order: sortOrder }),
    enabled: canView,
    placeholderData: (previous) => previous,
  });
  const activeTransactionsQuery = useQuery({
    queryKey: ["transactions", "empty-state"],
    queryFn: () => getTransactions({ page: 1, limit: 1 }),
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

  async function handleCreateTransactions(payload) {
    const result = await createTransactions(payload);
    await Promise.allSettled([
      queryClient.invalidateQueries({ queryKey: ["reports"] }),
      queryClient.invalidateQueries({ queryKey: ["explorer-options"] }),
      queryClient.invalidateQueries({ queryKey: ["explorer-summary"] }),
      queryClient.invalidateQueries({ queryKey: ["transactions"] }),
    ]);
    const id = result.inserted_transaction_ids?.[0];
    setSavedNotice({ id, message: `${result.inserted} transaksi ditambahkan, ${result.updated} ditimpa, ${result.skipped} dilewati.` });
    if (id) void locateSavedTransaction(id, filterParams, sortBy, sortOrder);
    return result;
  }

  async function locateSavedTransaction(id, params, orderBy, order) {
    const requestedState = JSON.stringify([params, orderBy, order]);
    const requestedLocation = navigationLocation.current;
    try {
      const { page: targetPage } = await getTransactionPosition(id, { ...params, limit: 20, sort_by: orderBy, sort_order: order });
      if (navigationState.current !== requestedState || navigationLocation.current !== requestedLocation) {
        setSavedNotice({ id, retry: true, message: "Transaksi tersimpan. Filter atau urutan berubah; cari kembali untuk menampilkan baris." });
        return;
      }
      if (targetPage) {
        setHighlightId(null);
        setViewMode("table");
        setNavigationTarget({ id, page: targetPage, state: requestedState });
        setPage(targetPage);
      } else {
        await getTransactionDetail(id);
        setSavedNotice({ id, hidden: true, message: "Transaksi berhasil disimpan, tetapi tersembunyi oleh filter aktif." });
      }
    } catch {
      setSavedNotice({ id, retry: true, message: "Transaksi berhasil disimpan, tetapi lokasinya belum dapat ditemukan. Coba lagi atau buka detail." });
    }
  }

  async function showSavedInTable(id) {
    const originalState = navigationState.current;
    const originalLocation = navigationLocation.current;
    try {
      const base = { limit: 20, sort_by: "transaction_date", sort_order: "asc" };
      if (!(await getTransactionPosition(id, base)).page) {
        setSavedNotice({ message: "Transaksi tidak lagi tersedia dalam cakupan akses Anda." });
        return;
      }
      const { filters: nextFilters, columns: nextColumns, removed } = await findHiddenFilters(
        filters, columnFilters,
        async (params) => Boolean((await getTransactionPosition(id, { ...base, ...params })).page),
      );
      if (navigationState.current !== originalState || navigationLocation.current !== originalLocation) {
        setSavedNotice({ id, retry: true, message: "Filter berubah saat pencarian. Coba lagi." });
        return;
      }
      const params = serializePeriodFilters(nextFilters);
      if (Object.keys(nextColumns).length) params.column_filters = JSON.stringify(nextColumns);
      const { page: targetPage } = await getTransactionPosition(id, { ...params, ...base });
      if (navigationState.current !== originalState || navigationLocation.current !== originalLocation) {
        setSavedNotice({ id, retry: true, message: "Tampilan berubah saat pencarian. Coba lagi." });
        return;
      }
      if (targetPage) {
        setFilters(nextFilters);
        setColumnFilters(nextColumns);
        setDraftSearch(nextFilters.q);
        setDateDraft({ date_from: nextFilters.date_from, date_to: nextFilters.date_to });
        setSortBy("transaction_date");
        setSortOrder("asc");
        setActiveViewName("");
        setSavedNotice({ id, message: `Filter disesuaikan: ${removed.join(", ") || "tidak ada"}. Urutan tanggal naik.` });
        setHighlightId(null);
        setViewMode("table");
        setNavigationTarget({ id, page: targetPage, state: JSON.stringify([params, "transaction_date", "asc"]) });
        setPage(targetPage);
      } else setSavedNotice({ id, retry: true, message: "Transaksi tersimpan, tetapi data berubah. Coba cari lagi." });
    } catch {
      setSavedNotice({ id, retry: true, message: "Transaksi tersimpan, tetapi tabel belum dapat disesuaikan. Coba lagi." });
    }
  }

  useEffect(() => {
    if (!navigationTarget || transactionsQuery.isFetching || transactionsQuery.isPlaceholderData || page !== navigationTarget.page) return;
    const frame = requestAnimationFrame(() => {
      if (navigationState.current !== navigationTarget.state) {
        setSavedNotice({ id: navigationTarget.id, retry: true, message: "Filter atau urutan berubah; cari kembali untuk menampilkan transaksi." });
        setNavigationTarget(null);
      } else if (transactionsQuery.isSuccess && transactionsQuery.data?.rows.some((row) => row.id === navigationTarget.id)) {
        setHighlightId(navigationTarget.id);
        setNavigationTarget(null);
      } else if (transactionsQuery.isSuccess || transactionsQuery.isError) {
        setSavedNotice({ id: navigationTarget.id, retry: true, message: "Transaksi tersimpan, tetapi data berubah atau tidak lagi tersedia. Coba cari lagi." });
        setNavigationTarget(null);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [navigationTarget, page, transactionsQuery.isFetching, transactionsQuery.isPlaceholderData, transactionsQuery.isSuccess, transactionsQuery.isError, transactionsQuery.data]);

  useEffect(() => {
    if (!highlightId) return;
    const timer = setTimeout(() => setHighlightId(null), 5000);
    return () => clearTimeout(timer);
  }, [highlightId]);

  async function handleValidateManualTransactions(payload) {
    return validateManualTransactions(payload);
  }

  function changeFilter(name, value) {
    if (MULTI_FILTER_KEYS[name]) {
      const values = Array.isArray(value) ? value : value ? [value] : [];
      if (name === "asal_kop") {
        const origin = values.length === 1 ? values[0] : "";
        let saved = { year: "", months: [] };
        try { if (origin) saved = readOriginPeriod(window.localStorage, periodActor, origin); } catch { /* Storage unavailable. */ }
        setFilters((previous) => ({ ...updateMultiFilter(previous, name, values), year: saved.year, month: "", months: saved.months }));
      } else setFilters((previous) => updateMultiFilter(previous, name, values));
      setPage(1);
      setActiveViewName("");
      return;
    }
    if (name === "month") {
      setFilters((previous) => ({ ...previous, month: "", months: value ? [Number(value)] : [] }));
    } else {
      setFilters((previous) => ({ ...previous, [name]: value }));
    }
    if (filters.asal_kop && (name === "year" || name === "month")) {
      try { writeOriginPeriod(window.localStorage, periodActor, filters.asal_kop, {
        year: name === "year" ? value : filters.year,
        months: name === "month" ? (value ? [Number(value)] : []) : filters.months,
      }); } catch { /* Storage unavailable. */ }
    }
    setPage(1);
    setActiveViewName("");
  }

  function changeDate(name, value) {
    const next = { ...dateDraft, [name]: value };
    setDateDraft(next);
    if (validDateRange(next)) {
      setFilters((previous) => ({ ...previous, ...next }));
      setPage(1);
      setActiveViewName("");
    }
  }

  function handleSearch(event) {
    event.preventDefault();
    changeFilter("q", draftSearch.trim());
  }

  function resetFilters(group = "all") {
    if ((group === "all" || group === "period") && filters.asal_kop) {
      try { writeOriginPeriod(window.localStorage, periodActor, filters.asal_kop, { year: "", months: [] }); } catch { /* Storage unavailable. */ }
    }
    if (group !== "period") setColumnFilters({});
    const keys =
      group === "period"
        ? PERIOD_FILTERS
        : group === "filters"
          ? DATA_FILTERS
          : [...PERIOD_FILTERS, ...DATA_FILTERS, "q"];
    setFilters((previous) => ({
      ...clearFilterGroup(previous, keys),
      ...(group !== "filters" ? { months: [] } : previous.asal_kop ? { year: "", month: "", months: [] } : {}),
    }));
    if (group !== "filters") setDateDraft({ date_from: "", date_to: "" });
    if (group === "all") setDraftSearch("");
    setPage(1);
    setActiveViewName("");
  }

  function handleSort(field, requestedOrder) {
    const next = getTransactionSort(field, sortBy, sortOrder, requestedOrder);
    setSortBy(next.sortBy);
    setSortOrder(next.sortOrder);
    setPage(1);
    setActiveViewName("");
  }

  function resetAppliedView() {
    resetFilters();
    setSortBy("transaction_date");
    setSortOrder("asc");
    setVisibleColumns(DEFAULT_EXPLORER_COLUMN_KEYS);
    setShowAdvanced(false);
    setViewMode("table");
    setChartDimension("month");
    setChartMetric("compare");
    setPivotRowDimension("date");
    setPivotColumnDimension("none");
    setPivotMetric("total_credit");
  }

  function applySavedView(config, name) {
    const { column_filters: savedColumnFilters, ...savedFilters } = config.filters;
    setColumnFilters(savedColumnFilters || {});
    setFilters({ asal_kop: "", depo_cabang: "", ...savedFilters, month: "", months: savedFilters.months?.length ? savedFilters.months : savedFilters.month ? [Number(savedFilters.month)] : [] });
    setDateDraft({ date_from: savedFilters.date_from || "", date_to: savedFilters.date_to || "" });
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
    let next = { ...filters, ...selection };
    for (const key of Object.keys(MULTI_FILTER_KEYS)) {
      if (Object.hasOwn(selection, key)) next = updateMultiFilter(next, key, selection[key] ? [selection[key]] : []);
    }
    if (selection.date_from) {
      next.date_from =
        filters.date_from && filters.date_from > selection.date_from
          ? filters.date_from
          : selection.date_from;
      next.date_to =
        filters.date_to && filters.date_to < selection.date_to
          ? filters.date_to
          : selection.date_to;
    }
    if (selection.date_from)
      setDateDraft({ date_from: next.date_from || "", date_to: next.date_to || "" });
    setFilters(next);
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
        accountName={user?.actorLabel}
        onBack={() => setTemporaryData(null)}
        onChangeFile={() => {
          setTemporaryData(null);
          setShowSandbox(true);
        }}
      />
    );

  const empty =
    canView &&
    reportsQuery.isSuccess &&
    activeTransactionsQuery.isSuccess &&
    activeTransactionsQuery.data?.pagination?.total === 0;
  const filterControls = {
    filters: { ...filters, month: singleMonth || "" },
    draftSearch,
    onDraftSearch: setDraftSearch,
    onSearch: handleSearch,
    onChange: changeFilter,
    dateDraft,
    onDateChange: changeDate,
    onReset: resetFilters,
    reports: reportsQuery.data || [],
    options: optionsQuery.data || { periods: [], departments: [], accounts: [] },
    showAdvanced,
    onToggleAdvanced: () => {
      setShowAdvanced(!showAdvanced);
      setActiveViewName("");
    },
    loading: transactionsQuery.isFetching,
  };
  const options = optionsQuery.data || {};
  const filterLabels = {
    year: "Tahun laporan",
    month: "Bulan laporan",
    period: "Periode",
    department_id: "Divisi",
    account_id: "Akun",
    asal_kop: "Asal KOP",
    depo_cabang: "Departemen",
    date_from: "Tanggal dari",
    date_to: "Tanggal sampai",
    record_type: "Jenis record",
    q: "Pencarian",
  };
  const filterItems = Object.entries(filters)
    .filter(([key, value]) => key !== "months" && value !== "" && value != null && (!Array.isArray(value) || value.length))
    .map(([key, value]) => {
      const singleKey = Object.keys(MULTI_FILTER_KEYS).find((name) => MULTI_FILTER_KEYS[name] === key);
      if (singleKey) return { key: singleKey, label: `${filterLabels[singleKey]}: ${value.length} dipilih` };
      let text = value;
      if (key === "month") text = formatMonth(Number(value));
      if (key === "department_id")
        text = options.departments?.find((item) => item.id === value)?.name || value;
      if (key === "account_id") {
        const account = options.accounts?.find((item) => item.id === value);
        text = account ? `${account.code}: ${account.name}` : value;
      }
      if (value === "__belum_diisi__") text = "Belum diisi";
      if (key === "record_type") text = value === "transaction" ? "Transaksi" : "Saldo Awal";
      return { key, label: `${filterLabels[key] || key}: ${text}` };
    });
  for (const [key, filter] of Object.entries(columnFilters)) {
    const label = EXPLORER_COLUMNS.find((column) => column.key === key)?.label || key;
    filterItems.push({
      key: `column:${key}`,
      label: `Kolom ${label}: ${typeof filter === "string" ? filter : filter.value}`,
    });
  }
  if (!filters.asal_kop && filters.months?.length) {
    filterItems.push({ key: "months", label: `Bulan laporan: ${filters.months.map(formatMonth).join(", ")}` });
  }
  function removeActiveFilter(key) {
    if (key === "months") {
      setFilters((previous) => ({ ...previous, month: "", months: [] }));
      setPage(1);
      setActiveViewName("");
      return;
    }
    if (key.startsWith("column:")) {
      setColumnFilters((previous) => {
        const next = { ...previous };
        delete next[key.slice(7)];
        return next;
      });
      setPage(1);
      setActiveViewName("");
      return;
    }
    if (key === "q") setDraftSearch("");
    if (key === "date_from" || key === "date_to") {
      setDateDraft({
        date_from: key === "date_from" ? "" : filters.date_from,
        date_to: key === "date_to" ? "" : filters.date_to,
      });
    }
    changeFilter(key, "");
  }
  const tools = [
    { key: "data", label: "Data dan ruang kerja", icon: Plus, target: "workspace-data-tools" },
    {
      key: "guide",
      label: "Panduan",
      icon: BookOpen,
      closeOnAction: true,
      panel: (
        <div className="floating-menu">
          <button type="button" onClick={() => setGuideMode("tour")}>Take a tour</button>
          {user?.permissions?.includes("imports.create") && (
            <button type="button" onClick={() => { setGuideMode("import"); setShowImport(true); }}>
              Panduan Import Excel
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
      disabled: !canView || empty,
      active: PERIOD_FILTERS.some((key) => Boolean(filters[key])) || Boolean(filters.months?.length),
      count: PERIOD_FILTERS.filter((key) => Boolean(filters[key])).length + (filters.months?.length ? 1 : 0),
      panel: <ExplorerFilters {...filterControls} section="period" />,
    },
    {
      key: "filters",
      label: "Filter data",
      icon: SlidersHorizontal,
      wide: true,
      disabled: !canView || empty,
      active:
        DATA_FILTERS.some((key) => Array.isArray(filters[key]) ? filters[key].length > 0 : Boolean(filters[key])) || Object.keys(columnFilters).length > 0,
      count:
        DATA_FILTERS.filter((key) => Array.isArray(filters[key]) ? filters[key].length > 0 : Boolean(filters[key])).length +
        Object.keys(columnFilters).length,
      panel: <ExplorerFilters {...filterControls} section="filters" />,
    },
    {
      key: "columns",
      label: "Kolom",
      icon: Columns3,
      disabled: !canView || empty,
      panel: (
        <ExplorerColumnPicker
          columns={EXPLORER_COLUMNS}
          selected={visibleColumns}
          onChange={changeVisibleColumns}
        />
      ),
    },
    {
      key: "view",
      label: "Tampilan data",
      icon: LayoutGrid,
      disabled: !canView || empty,
      target: "workspace-view-tools",
    },
    {
      key: "settings",
      label: "Pengelolaan",
      icon: Settings,
      target: "workspace-management-tools",
    },
    {
      key: "export",
      label: "Unduh Excel",
      icon: Download,
      disabled:
        !user?.permissions?.includes("explorer.export") &&
        !user?.permissions?.includes("imports.create"),
      closeOnAction: true,
      panel: (
        <div className="floating-menu">
          <button
            type="button"
            onClick={async () => {
              setDownloadError("");
              try {
                await downloadTemplateExcel();
              } catch {
                setDownloadError("Template Excel gagal diunduh. Silakan coba lagi.");
              }
            }}
          >
            <Download size={18} /> Download Template Excel
          </button>
          <button
            type="button"
            disabled={!user?.permissions?.includes("explorer.export") || empty || !canView}
            onClick={() => setShowExport(true)}
          >
            <Download size={18} /> Export Excel
          </button>
        </div>
      ),
    },
  ];

  return (
    <main className="workspace-canvas">
      {(guideMode === "tour" || guideMode === "complete") && <GuideOverlay mode={guideMode} onClose={() => setGuideMode(null)} />}
      <FloatingToolbar
        tools={tools}
        workspaceTitle={empty ? undefined : "Kas Operasional DEE"}
        accountLabel="Akun"
        accountName={user?.actorLabel}
        accountPanel={
          <div className="floating-menu">
            <strong>{user?.actorLabel || "Pengelola"}</strong>
            <p>{user?.accessType === "share" ? "Akses tautan" : "Ruang kerja"}</p>
            <button type="button" onClick={handleLogout} disabled={loggingOut} aria-label="Logout">
              <LogOut size={18} />
              {loggingOut ? "Keluar..." : "Keluar"}
            </button>
          </div>
        }
      />
      <FloatingToolPanel id="workspace-data-tools" label="Data dan ruang kerja" closeOnAction>
        <ExplorerCommandBar
          section="data"
          user={user}
          onImport={() => setShowImport(true)}
          onSandbox={onTemporary || (() => setShowSandbox(true))}
          onExport={() => setShowExport(true)}
          onTrash={() => setShowTrash(true)}
          onRollback={() => setShowRollback(true)}
          onReset={() => setShowReset(true)}
          onShares={() => {
            setShareViewId("");
            setShowShares(true);
          }}
          onViews={() => setShowViews(true)}
          onSettings={() => setShowSettings(true)}
          onAccess={onAccess}
          showExport={false}
        />
      </FloatingToolPanel>
      <FloatingToolPanel id="workspace-management-tools" label="Pengelolaan" closeOnAction>
        <ExplorerCommandBar
          section="settings"
          user={user}
          onSandbox={onTemporary || (() => setShowSandbox(true))}
          onTrash={() => setShowTrash(true)}
          onRollback={() => setShowRollback(true)}
          onReset={() => setShowReset(true)}
          onSettings={() => setShowSettings(true)}
          onAccess={onAccess}
        />
      </FloatingToolPanel>
      <div className="workspace-content">
        {savedNotice && (
          <div className="alert alert-success" role="status">
            {savedNotice.message}{" "}
            {savedNotice.id && (savedNotice.hidden || savedNotice.retry) && <button type="button" className="btn btn-sm btn-link" onClick={() => setDetailId(savedNotice.id)}>Lihat detail</button>}
            {savedNotice.id && savedNotice.hidden && <button type="button" className="btn btn-sm btn-link" onClick={() => showSavedInTable(savedNotice.id)}>Tampilkan di tabel</button>}
            {savedNotice.id && savedNotice.retry && <button type="button" className="btn btn-sm btn-link" onClick={() => locateSavedTransaction(savedNotice.id, filterParams, sortBy, sortOrder)}>Coba lagi</button>}
          </div>
        )}
        {downloadError && (
          <div className="alert alert-danger" role="alert">
            {downloadError}
          </div>
        )}
        {empty ? (
          <ExplorerEmptyState
            onImport={() => setShowImport(true)}
            onCreate={
              user?.permissions?.includes("transactions.create")
                ? () => setShowManualEntry(true)
                : undefined
            }
            disabled={!user?.permissions?.includes("imports.create")}
            source={
              user?.permissions?.includes("imports.create")
                ? "Ruang kerja · Penyimpanan melalui import dan konfirmasi"
                : "Akun ini tidak memiliki izin import ke database"
            }
          />
        ) : (
          <>
            {(canShowSummary || activeViewName || user?.accessType === "share") && (
              <div className="workspace-context">
                <div>
                  {canShowSummary && <p>KOP {filters.asal_kop} · {selectedPeriod}</p>}
                  {canShowSummary && sourceFiles.length === 1 && (
                    <p className="workspace-source-file">File Excel: {sourceFiles[0].filename}</p>
                  )}
                  {canShowSummary && sourceFiles.length > 1 && (
                    <details className="workspace-source-files">
                      <summary>{sourceFiles.length} file Excel</summary>
                      <ul>
                        {sourceFiles.map((file) => (
                          <li key={file.id}>{file.filename}</li>
                        ))}
                      </ul>
                    </details>
                  )}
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
                {user?.accessType === "share" && (
                  <div className="workspace-source">
                    <ShieldCheck size={15} /> Akses Tautan
                  </div>
                )}
              </div>
            )}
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
                <FloatingToolPanel id="workspace-view-tools" label="Tampilan data" closeOnAction>
                  <div className="workspace-view-panel">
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
                  </div>
                </FloatingToolPanel>
                <OriginTabs
                  origins={options.asal_kop || []}
                  hasUnknown={options.has_unknown_asal_kop}
                  value={filters.asal_kop || ""}
                  loading={optionsQuery.isPending}
                  error={optionsQuery.isError}
                  onRetry={() => optionsQuery.refetch()}
                  onChange={(value) => {
                    if (value !== (filters.asal_kop || "") || selectedValues(filters, "asal_kop").length > 1) changeFilter("asal_kop", value);
                  }}
                />
                {filters.asal_kop && (
                  <OriginPeriodSelector
                    year={filters.year}
                    months={filters.months || []}
                    years={[...new Set((reportsQuery.data || []).map((report) => report.year))].sort((a, b) => b - a)}
                    onChange={(year, months) => {
                      setFilters((previous) => ({ ...previous, year, month: "", months }));
                      try { writeOriginPeriod(window.localStorage, periodActor, filters.asal_kop, { year, months }); } catch { /* Storage unavailable. */ }
                      setPage(1);
                      setActiveViewName("");
                    }}
                  />
                )}
                {viewMode !== "table" && (
                  <ExplorerFilters {...filterControls} section="search" />
                )}
                {viewMode !== "table" && <ActiveFilters
                  items={filters.asal_kop ? filterItems.filter((item) => !["asal_kop", "year", "month"].includes(item.key)) : filterItems}
                  showReset={Boolean(filters.asal_kop || filters.months?.length)}
                  onRemove={removeActiveFilter}
                  onReset={() => resetFilters("all")}
                />}
                {!transactionsQuery.isFetching &&
                  !transactionsQuery.isError &&
                  transactionsQuery.data?.pagination?.total === 0 &&
                  (filters.year || filters.month) &&
                  (filters.date_from || filters.date_to) && (
                    <p className="filter-period-hint" role="status">
                      Tidak ada transaksi yang cocok dengan periode laporan, tanggal transaksi, dan
                      filter lain yang dipilih.
                    </p>
                  )}
                {canShowSummary && (
                  <ExplorerSummary
                    summary={summaryQuery.data}
                    balanceSummary={summaryQuery.data?.balance_summary}
                    loading={summaryQuery.isPending}
                  />
                )}
                {summaryQuery.isError && (
                  <div className="alert alert-warning small">
                    Ringkasan belum bisa dimuat: {getApiErrorMessage(summaryQuery.error)}
                  </div>
                )}
                {viewMode === "table" ? (
                  <ExplorerTable
                    activeFilters={<ActiveFilters items={filters.asal_kop ? filterItems.filter((item) => !["asal_kop", "year", "month"].includes(item.key)) : filterItems} showReset={Boolean(filters.asal_kop || filters.months?.length)} onRemove={removeActiveFilter} onReset={() => resetFilters("all")} />}
                    searchControls={filterControls}
                    insertGaps={transactionsQuery.data?.pagination?.insert_gaps || []}
                    onInsert={(gap) => {
                      const row = transactionsQuery.data?.rows.find((item) => item.id === gap.above_id);
                      if (!row?.report) return;
                      setInsertionContext({ gap, origin: row.asal_kop, report: row.report,
                        view: { ...filterParams, page, limit: 20, sort_by: sortBy, sort_order: sortOrder },
                        state: JSON.stringify([filterParams, page, sortBy, sortOrder, viewMode]) });
                    }}
                    highlightId={highlightId}
                    rows={transactionsQuery.data?.rows || []}
                    pagination={transactionsQuery.data?.pagination}
                    loading={transactionsQuery.isPending}
                    error={
                      transactionsQuery.isError ? getApiErrorMessage(transactionsQuery.error) : ""
                    }
                    onRetry={() => transactionsQuery.refetch()}
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                    onToggleDateOrder={(direction) => handleSort("transaction_date", direction)}
                    columnFilters={columnFilters}
                    onClearColumnFilters={() => {
                      setColumnFilters({});
                      setPage(1);
                      setActiveViewName("");
                    }}
                    filtering={transactionsQuery.isFetching && !transactionsQuery.isPending}
                    onColumnFilter={(key, value) => {
                      setColumnFilters((current) => {
                        const next = { ...current };
                        if (value) next[key] = value;
                        else delete next[key];
                        return next;
                      });
                      setPage(1);
                      setActiveViewName("");
                    }}
                    onPage={setPage}
                    onDetail={setDetailId}
                    hasReports={Boolean(reportsQuery.data?.length)}
                    visibleColumns={visibleColumns}
                    canCreate={Boolean(user?.permissions?.includes("transactions.create"))}
                    canManageMasters={Boolean(user?.permissions?.includes("masters.manage"))}
                    canOverwrite={Boolean(user?.permissions?.includes("transactions.overwrite"))}
                    defaultYear={Number(filters.year) || new Date().getFullYear()}
                    defaultMonth={Number(singleMonth) || new Date().getMonth() + 1}
                    onCreate={handleCreateTransactions}
                    onValidate={handleValidateManualTransactions}
                    onManageMasters={() => setShowSettings(true)}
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
          </>
        )}
      </div>
      {detailId && (
        <ExplorerDetailModal transactionId={detailId} onClose={() => setDetailId(null)} />
      )}
      {showSettings && <MasterSettingsPanel onClose={() => setShowSettings(false)} />}
      {showManualEntry && (
        <ExplorerManualEntry
          defaultYear={Number(filters.year) || new Date().getFullYear()}
          defaultMonth={Number(singleMonth) || new Date().getMonth() + 1}
          onSave={handleCreateTransactions}
          onValidate={handleValidateManualTransactions}
          canManageMasters={Boolean(user?.permissions?.includes("masters.manage"))}
          canOverwrite={Boolean(user?.permissions?.includes("transactions.overwrite"))}
          onManageMasters={() => setShowSettings(true)}
          onCancel={() => setShowManualEntry(false)}
          onSaved={() => setShowManualEntry(false)}
        />
      )}
      {insertionContext && (
        <ExplorerManualEntry
          defaultYear={insertionContext.report.year}
          defaultMonth={insertionContext.report.month}
          insertionContext={insertionContext}
          insertionInvalid={insertionContext.state !== JSON.stringify([filterParams, page, sortBy, sortOrder, viewMode])}
          onSave={handleCreateTransactions}
          onValidate={handleValidateManualTransactions}
          canManageMasters={Boolean(user?.permissions?.includes("masters.manage"))}
          canOverwrite={false}
          onManageMasters={() => setShowSettings(true)}
          onCancel={() => setInsertionContext(null)}
          onSaved={() => setInsertionContext(null)}
        />
      )}
      {showImport && (
        <ImportInspectorModal
          guideActive={guideMode === "import"}
          onGuideClose={() => setGuideMode(null)}
          onClose={(saved) => { setShowImport(false); setGuideMode(saved && guideMode === "import" ? "complete" : null); }}
        />
      )}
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
      {showReset && (
        <ExplorerResetPanel
          onClose={() => setShowReset(false)}
          onReset={() => {
            setDetailId(null);
            setShowImport(false);
            setShowRollback(false);
            setShowTrash(false);
            setPage(1);
            queryClient.removeQueries({ queryKey: ["transaction-detail"] });
            queryClient.removeQueries({ queryKey: ["transaction-revisions"] });
            queryClient.invalidateQueries();
          }}
        />
      )}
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
          filters={{ ...filters, column_filters: columnFilters }}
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
