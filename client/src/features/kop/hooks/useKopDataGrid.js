import { useCallback, useRef, useState } from "react";

import { DEFAULT_KOP_PAGE_SIZE } from "../components/kopDataGridConfig";

const INITIAL_PAGINATION = {
  currentPage: 1,
  totalPages: 1,
};

function useKopDataGrid() {
  const gridApiRef = useRef(null);
  const [searchText, setSearchText] = useState("");
  const [pageSize, setPageSize] = useState(DEFAULT_KOP_PAGE_SIZE);
  const [pagination, setPagination] = useState(INITIAL_PAGINATION);

  const syncPagination = useCallback((api) => {
    setPagination({
      currentPage: api.paginationGetCurrentPage() + 1,
      totalPages: Math.max(api.paginationGetTotalPages(), 1),
    });
  }, []);

  const handleGridReady = useCallback(
    ({ api }) => {
      gridApiRef.current = api;
      syncPagination(api);
    },
    [syncPagination],
  );

  const handlePaginationChanged = useCallback(
    ({ api }) => {
      syncPagination(api);
    },
    [syncPagination],
  );

  const handleSearchChange = useCallback((event) => {
    setSearchText(event.target.value);
  }, []);

  const handlePageSizeChange = useCallback((event) => {
    setPageSize(Number(event.target.value));
  }, []);

  const goToPreviousPage = useCallback(() => {
    gridApiRef.current?.paginationGoToPreviousPage();
  }, []);

  const goToNextPage = useCallback(() => {
    gridApiRef.current?.paginationGoToNextPage();
  }, []);

  const refreshGrid = useCallback(() => {
    gridApiRef.current?.refreshCells({ force: true });
  }, []);

  const autoSizeColumns = useCallback(() => {
    gridApiRef.current?.autoSizeAllColumns();
  }, []);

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
