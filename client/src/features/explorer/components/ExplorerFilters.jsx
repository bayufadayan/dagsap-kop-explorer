import "./ExplorerFilters.css";

import { ChevronDown, RotateCcw, Search, SlidersHorizontal } from "lucide-react";

import { formatMonth } from "../helper/explorerFormat";

export default function ExplorerFilters({
  filters,
  draftSearch,
  onDraftSearch,
  onSearch,
  onChange,
  onReset,
  reports,
  options,
  showAdvanced,
  onToggleAdvanced,
  loading,
}) {
  const activeFilterCount = Object.values(filters).filter((value) => value !== "").length;
  const years = [...new Set(reports.map((report) => report.year))].sort((a, b) => b - a);
  const availableMonths = [
    ...new Set(
      reports
        .filter((report) => !filters.year || report.year === Number(filters.year))
        .map((report) => report.month),
    ),
  ].sort((a, b) => a - b);

  return (
    <section className="explorer-filter-panel" aria-label="Pencarian dan filter">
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
        <button
          type="button"
          id="explorer-filter-toggle"
          className={`btn btn-sm explorer-filter-btn ${showAdvanced ? "active" : ""}`}
          onClick={onToggleAdvanced}
          aria-expanded={showAdvanced}
          aria-controls="explorer-filter-fields"
        >
          <SlidersHorizontal size={16} /> Filter{" "}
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
          onClick={onReset}
          title="Reset semua filter"
          aria-label="Reset semua filter"
          disabled={activeFilterCount === 0 && !draftSearch}
        >
          <RotateCcw size={16} />
        </button>
      </div>
      <div id="explorer-filter-fields" className="explorer-filter-fields" hidden={!showAdvanced}>
        <div className="explorer-filter-selects">
          <label>
            <span>Tahun</span>
            <select value={filters.year} onChange={(event) => onChange("year", event.target.value)}>
              <option value="">Semua Tahun</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Bulan</span>
            <select
              value={filters.month}
              onChange={(event) => onChange("month", event.target.value)}
            >
              <option value="">Semua Bulan</option>
              {availableMonths.map((month) => (
                <option key={month} value={month}>
                  {formatMonth(month)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Periode</span>
            <select
              value={filters.period}
              onChange={(event) => onChange("period", event.target.value)}
            >
              <option value="">Semua Periode</option>
              {options.periods.map((period) => (
                <option key={period} value={period}>
                  {period}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Departemen</span>
            <select
              value={filters.department_id}
              onChange={(event) => onChange("department_id", event.target.value)}
            >
              <option value="">Semua Departemen</option>
              {options.departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="explorer-filter-advanced">
          <label>
            <span>Kode akun</span>
            <select
              value={filters.account_id}
              onChange={(event) => onChange("account_id", event.target.value)}
            >
              <option value="">Semua Akun</option>
              {options.accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.code}: {account.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Tanggal dari</span>
            <input
              type="date"
              value={filters.date_from}
              onChange={(event) => onChange("date_from", event.target.value)}
            />
          </label>
          <label>
            <span>Tanggal sampai</span>
            <input
              type="date"
              min={filters.date_from || undefined}
              value={filters.date_to}
              onChange={(event) => onChange("date_to", event.target.value)}
            />
          </label>
          <label>
            <span>Jenis record</span>
            <select
              value={filters.record_type}
              onChange={(event) => onChange("record_type", event.target.value)}
            >
              <option value="">Semua Jenis</option>
              <option value="transaction">Transaksi</option>
              <option value="opening_balance">Saldo Awal</option>
            </select>
          </label>
        </div>
      </div>
    </section>
  );
}
