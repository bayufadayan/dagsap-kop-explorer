import "./ExplorerFilters.css";

import { ChevronDown, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { useId } from "react";

import { MULTI_FILTER_KEYS, selectedValues } from "../../home/helper/multiSelectFilters";
import { formatMonth } from "../helper/explorerFormat";
import DateRangeFields from "./DateRangeFields";
import FilterSearchSelect from "./FilterSearchSelect";

export default function ExplorerFilters({
  filters,
  draftSearch,
  onDraftSearch,
  onSearch,
  onChange,
  dateDraft,
  onDateChange,
  onReset,
  reports,
  options,
  showAdvanced,
  onToggleAdvanced,
  loading,
  section = "all",
  inlineSearch = false,
}) {
  const fieldsId = useId();
  const activeFilterCount = Object.entries(filters).filter(([key, value]) => key !== "months" && !(key === "month" && filters.months?.length) && (Array.isArray(value) ? value.length : value !== "")).length
    + (filters.months?.length ? 1 : 0);
  const years = [...new Set(reports.map((report) => report.year))].sort((a, b) => b - a);
  const availableMonths = [...new Set(reports.map((report) => report.month))].sort((a, b) => a - b);
  const fields = [
    {
      key: "year",
      label: "Tahun",
      group: "period",
      empty: "Semua Tahun",
      options: years.map((year) => [year, year]),
    },
    {
      key: "month",
      label: "Bulan",
      group: "period",
      empty: "Semua Bulan",
      options: availableMonths.map((month) => [month, formatMonth(month)]),
    },
    {
      key: "period",
      label: "Periode",
      group: "period",
      empty: "Semua Periode",
      options: options.periods.map((period) => [period, period]),
    },
    {
      key: "department_id",
      label: "Divisi",
      group: "filters",
      empty: "Semua Divisi",
      options: options.departments.map((department) => [department.id, department.name]),
    },
    {
      key: "account_id",
      label: "Kode akun",
      group: "filters",
      empty: "Semua Akun",
      options: options.accounts.map((account) => [account.id, `${account.code}: ${account.name}`]),
    },
    {
      key: "asal_kop",
      label: "Asal KOP",
      group: "filters",
      empty: "Semua Asal KOP",
      options: [
        ...(options.asal_kop || []).map((value) => [value, value]),
        ...(options.has_unknown_asal_kop ? [["__belum_diisi__", "Belum diisi"]] : []),
      ],
    },
    {
      key: "depo_cabang",
      label: "Departemen",
      group: "filters",
      empty: "Semua Departemen",
      options: [
        ...(options.depo_cabang || []).map((value) => [value, value]),
        ...(options.has_unknown_depo_cabang ? [["__belum_diisi__", "Belum diisi"]] : []),
      ],
    },
    {
      key: "record_type",
      label: "Jenis record",
      group: "filters",
      empty: "Semua Jenis",
      options: [
        ["transaction", "Transaksi"],
        ["opening_balance", "Saldo Awal"],
      ],
    },
  ];
  return (
    <section
      className={`explorer-filter-panel${inlineSearch ? " explorer-filter-panel-inline-search" : ""}`}
      aria-label="Pencarian dan filter"
    >
      {(section === "all" || section === "search") && (
        <div className="explorer-filter-top">
          <form className="explorer-search" onSubmit={onSearch}>
            <Search size={17} className="explorer-search-icon" />
            <input
              value={draftSearch}
              maxLength={150}
              onChange={(event) => onDraftSearch(event.target.value)}
              placeholder="Cari keterangan, PIC, akun, atau referensi..."
              aria-label="Cari transaksi"
            />
            <button type="submit" className="btn btn-sm btn-kop" disabled={loading}>
              Cari
            </button>
          </form>
          {section === "all" && (
            <>
              <button
                type="button"
                className={`btn btn-sm explorer-filter-btn ${showAdvanced ? "active" : ""}`}
                onClick={onToggleAdvanced}
                aria-expanded={showAdvanced}
                aria-controls={fieldsId}
              >
                <SlidersHorizontal size={16} /> Filter
                {activeFilterCount > 0 && (
                  <span
                    className="explorer-filter-count"
                    aria-label={`${activeFilterCount} filter aktif`}
                  >
                    {activeFilterCount}
                  </span>
                )}
                <ChevronDown size={14} className="explorer-filter-chevron" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-sm explorer-filter-btn"
                onClick={() => onReset("all")}
                title="Reset semua filter"
                aria-label="Reset semua filter"
                disabled={activeFilterCount === 0 && !draftSearch}
              >
                <RotateCcw size={16} />
              </button>
            </>
          )}
        </div>
      )}
      {section !== "search" && (
        <div
          id={fieldsId}
          className="explorer-filter-fields"
          hidden={section === "all" && !showAdvanced}
        >
          <div className="explorer-filter-selects">
            {fields
              .filter((field) => section === "all" || field.group === section)
              .map((field) => (
                <FilterSearchSelect
                  key={field.key}
                  label={field.label}
                  value={MULTI_FILTER_KEYS[field.key] ? selectedValues(filters, field.key) : filters[field.key]}
                  multiple={Boolean(MULTI_FILTER_KEYS[field.key])}
                  selectedLabel={field.key === "month" && filters.months?.length > 1
                    ? filters.months.map(formatMonth).join(", ")
                    : undefined}
                  empty={field.empty}
                  options={field.options}
                  onChange={(value) => onChange(field.key, value)}
                />
              ))}
            {(section === "period" || section === "all") && (
              <DateRangeFields dates={dateDraft} onChange={onDateChange} />
            )}
          </div>
          {(section === "period" || section === "all") && (
            <p className="filter-period-hint">
              Tahun dan bulan mengikuti laporan; tanggal mengikuti tanggal transaksi. Keduanya
              diterapkan bersama.
            </p>
          )}
          {section !== "all" && (
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => onReset(section)}
            >
              {section === "period" ? "Reset periode" : "Reset filter data"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
