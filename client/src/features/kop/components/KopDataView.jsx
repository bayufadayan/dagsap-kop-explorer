import PropTypes from "prop-types";
import { AgGridProvider, AgGridReact } from "ag-grid-react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import useKopDataGrid from "../hooks/useKopDataGrid";
import "./KopDataView.css";
import {
  defaultKopColumnDefinition,
  getKopRowId,
  KOP_GRID_MODULES,
  KOP_PAGE_SIZE_OPTIONS,
  kopColumnDefinitions,
  kopGridTheme,
} from "./kopDataGridConfig";

const activeFilters = [
  "Periode II",
  "April 2026",
  "Semua Tanggal",
  "Tanpa Grouping",
];

function KopDataView({ data, onRefresh }) {
  const totalRecords = data.length;
  const {
    autoSizeColumns,
    canGoToNextPage,
    canGoToPreviousPage,
    currentPage,
    goToNextPage,
    goToPreviousPage,
    handleGridReady,
    handlePageSizeChange,
    handlePaginationChanged,
    handleSearchChange,
    pageSize,
    refreshGrid,
    searchText,
    totalPages,
  } = useKopDataGrid();

  const handleRefresh = async () => {
    await onRefresh();
    refreshGrid();
  };

  return (
    <section className="kop-data-view" aria-labelledby="kop-data-title">
      <div className="kop-data-filters" aria-label="Filter aktif">
        {activeFilters.map((filter) => (
          <span className="kop-data-filter-chip" key={filter}>
            {filter}
          </span>
        ))}

        <button
          className="kop-data-filter-clear"
          type="button"
          aria-label="Hapus semua filter"
          title="Hapus semua filter"
        >
          <X aria-hidden="true" size={14} strokeWidth={1.8} />
        </button>
      </div>

      <article className="kop-data-card">
        <header className="kop-data-card__toolbar">
          <div className="kop-data-card__heading">
            <h1 id="kop-data-title">Data KOP</h1>
            <span>{totalRecords} record</span>
          </div>

          <div className="kop-data-card__controls">
            <div className="kop-data-card__actions">
              <label className="kop-data-search">
                <Search aria-hidden="true" size={16} strokeWidth={1.8} />
                <input
                  type="search"
                  placeholder="Cari keterangan, PIC, atau nomor akun"
                  aria-label="Cari data KOP"
                  value={searchText}
                  onChange={handleSearchChange}
                />
              </label>

              <button
                className="kop-data-icon-button"
                type="button"
                aria-label="Muat ulang data"
                title="Muat ulang data"
                onClick={() => void handleRefresh()}
              >
                <RefreshCw aria-hidden="true" size={16} strokeWidth={1.8} />
              </button>

              <button
                className="kop-data-icon-button"
                type="button"
                aria-label="Sesuaikan lebar kolom"
                title="Sesuaikan lebar kolom"
                onClick={autoSizeColumns}
              >
                <Columns3 aria-hidden="true" size={16} strokeWidth={1.8} />
              </button>
            </div>

            <div className="kop-data-pagination" aria-label="Pagination tabel">
              <label className="kop-data-page-size">
                <select
                  aria-label="Jumlah record per halaman"
                  value={pageSize}
                  onChange={handlePageSizeChange}
                >
                  {KOP_PAGE_SIZE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option} per halaman
                    </option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" size={12} strokeWidth={1.8} />
              </label>

              <button
                className="kop-data-pagination__button"
                type="button"
                aria-label="Halaman sebelumnya"
                disabled={!canGoToPreviousPage}
                onClick={goToPreviousPage}
              >
                <ChevronLeft aria-hidden="true" size={14} strokeWidth={1.8} />
              </button>

              <span>
                {currentPage} dari {totalPages}
              </span>

              <button
                className="kop-data-pagination__button"
                type="button"
                aria-label="Halaman berikutnya"
                disabled={!canGoToNextPage}
                onClick={goToNextPage}
              >
                <ChevronRight aria-hidden="true" size={14} strokeWidth={1.8} />
              </button>
            </div>
          </div>
        </header>

        <div className="kop-data-grid">
          <AgGridProvider modules={KOP_GRID_MODULES}>
            <AgGridReact
              animateRows={false}
              cacheQuickFilter
              columnDefs={kopColumnDefinitions}
              defaultColDef={defaultKopColumnDefinition}
              domLayout="autoHeight"
              enableCellTextSelection
              getRowId={getKopRowId}
              pagination
              paginationPageSize={pageSize}
              paginationPageSizeSelector={false}
              quickFilterText={searchText}
              rowData={data}
              suppressPaginationPanel
              suppressScrollOnNewData
              theme={kopGridTheme}
              onGridReady={handleGridReady}
              onPaginationChanged={handlePaginationChanged}
            />
          </AgGridProvider>
        </div>
      </article>
    </section>
  );
}

KopDataView.propTypes = {
  data: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
      date: PropTypes.string.isRequired,
      pic: PropTypes.string.isRequired,
      department: PropTypes.string.isRequired,
      accountNumber: PropTypes.string.isRequired,
      accountName: PropTypes.string.isRequired,
      description: PropTypes.string.isRequired,
      referenceNumber: PropTypes.string.isRequired,
      debit: PropTypes.number.isRequired,
      credit: PropTypes.number.isRequired,
      balance: PropTypes.number.isRequired,
      period: PropTypes.string.isRequired,
    }),
  ).isRequired,
  onRefresh: PropTypes.func.isRequired,
};

export default KopDataView;
