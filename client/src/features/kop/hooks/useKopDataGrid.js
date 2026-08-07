import { useRef, useState } from "react";

import { DEFAULT_KOP_PAGE_SIZE } from "../components/kop-data-view/kopDataGridConfig";

const INITIAL_PAGINATION = {
  currentPage: 1,
  totalPages: 1,
};

function useKopDataGrid() {
  const gridApiRef = useRef(null);
  const [searchText, setSearchText] = useState("");
  const [pageSize, setPageSize] = useState(DEFAULT_KOP_PAGE_SIZE);
  const [pagination, setPagination] = useState(INITIAL_PAGINATION);

  function syncPagination(api) {
    setPagination({
      currentPage: api.paginationGetCurrentPage() + 1,
      totalPages: Math.max(api.paginationGetTotalPages(), 1),
    });
  }

  function handleGridReady(event) {
    gridApiRef.current = event.api;
    syncPagination(event.api);
  }

  function handlePaginationChanged(event) {
    syncPagination(event.api);
  }

  function handleSearchChange(event) {
    setSearchText(event.target.value);
  }

  function handlePageSizeChange(event) {
    setPageSize(Number(event.target.value));
  }

  function goToPreviousPage() {
    gridApiRef.current?.paginationGoToPreviousPage();
  }

  function goToNextPage() {
    gridApiRef.current?.paginationGoToNextPage();
  }

  function refreshGrid() {
    gridApiRef.current?.refreshCells({ force: true });
  }

  function autoSizeColumns() {
    gridApiRef.current?.autoSizeAllColumns();
  }

  return {
    autoSizeColumns,
    canGoToNextPage: pagination.currentPage < pagination.totalPages,
    canGoToPreviousPage: pagination.currentPage > 1,
    currentPage: pagination.currentPage,
    goToNextPage,
    goToPreviousPage,
    handleGridReady,
    handlePageSizeChange,
    handlePaginationChanged,
    handleSearchChange,
    pageSize,
    refreshGrid,
    searchText,
    totalPages: pagination.totalPages,
  };
}

export default useKopDataGrid;
