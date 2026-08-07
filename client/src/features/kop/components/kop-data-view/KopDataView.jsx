import { lazy, Suspense, useMemo } from "react";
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

import useKopDataGrid from "../../hooks/useKopDataGrid";
import KopPivotView from "./KopPivotView";
import "./KopDataView.css";
import {
  defaultKopColumnDefinition,
  getKopRowId,
  KOP_GRID_MODULES,
  KOP_PAGE_SIZE_OPTIONS,
  kopColumnDefinitions,
  kopGridTheme,
} from "./kopDataGridConfig";

const KopChartView = lazy(() => import("./KopChartView"));

const layerFields = {
  account: ["accountNumber", "accountName"],
  identity: ["date", "pic", "department", "period"],
  reference: ["referenceNumber"],
  transaction: ["description", "debit", "credit", "balance"],
};

const searchableFields = [
  "date",
  "pic",
  "department",
  "accountNumber",
  "accountName",
  "description",
  "referenceNumber",
  "period",
];

const viewLabels = {
  chart: "Grafik",
  pivot: "Pivot",
  table: "Tabel",
};

function getVisibleColumnDefinitions(layers) {
  const visibleFields = [];

  Object.keys(layers).forEach((layerName) => {
    if (layers[layerName]) {
      const fields = layerFields[layerName] || [];
      visibleFields.push(...fields);
    }
  });

  return kopColumnDefinitions.filter((column) => {
    return visibleFields.includes(column.field);
  });
}

function filterKopData(data, searchText) {
  const searchKeyword = searchText.trim().toLocaleLowerCase("id");

  if (searchKeyword === "") {
    return data;
  }

  return data.filter((record) => {
    return searchableFields.some((field) => {
      const value = record[field] || "";
      return String(value).toLocaleLowerCase("id").includes(searchKeyword);
    });
  });
}

function KopDataView({
  activeFilters,
  data,
  layers,
  onClearFilter,
  onClearFilters,
  onRefresh,
  viewMode,
}) {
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

  const columnDefinitions = useMemo(() => {
    return getVisibleColumnDefinitions(layers);
  }, [layers]);

  const filteredData = useMemo(() => {
    return filterKopData(data, searchText);
  }, [data, searchText]);

  const handleRefresh = async () => {
    await onRefresh();
    refreshGrid();
  };

  const renderView = () => {
    if (viewMode === "chart") {
      return (
        <Suspense
          fallback={
            <div className="kop-data-empty-view">Menyiapkan grafik...</div>
          }
        >
          <KopChartView data={filteredData} />
        </Suspense>
      );
    }

    if (viewMode === "pivot") {
      return <KopPivotView data={filteredData} />;
    }

    if (columnDefinitions.length === 0) {
      return (
        <div className="kop-data-empty-view">
          Aktifkan minimal satu lapisan kolom dari toolbar.
        </div>
      );
    }

    return (
      <div className="kop-data-grid">
        <AgGridProvider modules={KOP_GRID_MODULES}>
          <AgGridReact
            animateRows={false}
            columnDefs={columnDefinitions}
            defaultColDef={defaultKopColumnDefinition}
            domLayout="autoHeight"
            enableCellTextSelection
            getRowId={getKopRowId}
            pagination
            paginationPageSize={pageSize}
            paginationPageSizeSelector={false}
            rowData={filteredData}
            suppressPaginationPanel
            suppressScrollOnNewData
            theme={kopGridTheme}
            onGridReady={handleGridReady}
            onPaginationChanged={handlePaginationChanged}
          />
        </AgGridProvider>
      </div>
    );
  };

  return (
    <section className="kop-data-view" aria-labelledby="kop-data-title">
      {activeFilters.length > 0 && (
        <div className="kop-data-filters" aria-label="Filter aktif">
          {activeFilters.map((filter) => (
            <button
              className="kop-data-filter-chip"
              type="button"
              aria-label={`Hapus filter ${filter.label}`}
              key={filter.id}
              onClick={() => onClearFilter(filter.id)}
            >
              {filter.label}
              <X aria-hidden="true" size={12} strokeWidth={2} />
            </button>
          ))}

          <button
            className="kop-data-filter-clear"
            type="button"
            aria-label="Hapus semua filter"
            title="Hapus semua filter"
            onClick={onClearFilters}
          >
            <X aria-hidden="true" size={14} strokeWidth={1.8} />
          </button>
        </div>
      )}

      <article className="kop-data-card">
        <header className="kop-data-card__toolbar">
          <div className="kop-data-card__heading">
            <h1 id="kop-data-title">Data KOP</h1>
            <span>{filteredData.length} record</span>
            <span className="kop-data-card__view-badge">{viewLabels[viewMode]}</span>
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
                onClick={handleRefresh}
              >
                <RefreshCw aria-hidden="true" size={16} strokeWidth={1.8} />
              </button>

              {viewMode === "table" && (
                <button
                  className="kop-data-icon-button"
                  type="button"
                  aria-label="Sesuaikan lebar kolom"
                  title="Sesuaikan lebar kolom"
                  onClick={autoSizeColumns}
                >
                  <Columns3 aria-hidden="true" size={16} strokeWidth={1.8} />
                </button>
              )}
            </div>

            {viewMode === "table" && (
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

                <span>{currentPage} dari {totalPages}</span>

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
            )}
          </div>
        </header>

        {renderView()}
      </article>
    </section>
  );
}

KopDataView.propTypes = {
  activeFilters: PropTypes.arrayOf(
    PropTypes.shape({ id: PropTypes.string.isRequired, label: PropTypes.string.isRequired }),
  ).isRequired,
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
  layers: PropTypes.object.isRequired,
  onClearFilter: PropTypes.func.isRequired,
  onClearFilters: PropTypes.func.isRequired,
  onRefresh: PropTypes.func.isRequired,
  viewMode: PropTypes.oneOf(["table", "chart", "pivot"]).isRequired,
};

export default KopDataView;
