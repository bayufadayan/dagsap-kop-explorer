import { AllCommunityModule, ModuleRegistry, themeQuartz } from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { EXPLORER_COLUMNS } from "../../views/helper/viewsColumns";
import { formatDate, formatMoney, formatRunningBalance } from "../helper/explorerFormat";
import { allowsNativeTab } from "../helper/transactionInsertion";
import ExplorerGridHeader from "./ExplorerGridHeader";
import ExplorerInsertButton from "./ExplorerInsertButton";

ModuleRegistry.registerModules([AllCommunityModule]);

const theme = themeQuartz.withParams({
  fontFamily: "inherit",
  fontSize: 13,
  backgroundColor: "#ffffff",
  foregroundColor: "#26382f",
  headerBackgroundColor: "#e7ece8",
  headerTextColor: "#26382f",
  borderColor: "#d9e0da",
  rowHoverColor: "#eef4ef",
  headerHeight: 46,
  rowHeight: 52,
  wrapperBorder: false,
  wrapperBorderRadius: 0,
});

const sortableColumns = ["transaction_date", "pic_name", "description", "debit", "credit"];

export default function ExplorerTransactionGrid({
  rows,
  visibleColumns,
  sortBy,
  sortOrder,
  onSort,
  onDetail,
  columnStateRef,
  columnFilters,
  onColumnFilter,
  highlightId,
  insertGaps,
  onInsert,
}) {
  const gridRef = useRef(null);
  const gridContainerRef = useRef(null);
  const hideTimerRef = useRef(null);
  const touchTimerRef = useRef(null);
  const [insertOverlay, setInsertOverlay] = useState(null);
  const [expandedCell, setExpandedCell] = useState(null);
  const [gridReady, setGridReady] = useState(false);
  const expandedCellRef = useRef(null);
  const overlayHideDelayMs = 700;
  useEffect(() => {
    if (!highlightId) return;
    const frame = requestAnimationFrame(() => {
      const node = gridRef.current?.api.getRowNode(highlightId);
      if (node) {
        gridRef.current.api.ensureIndexVisible(node.rowIndex, "middle");
        document.querySelector(`.explorer-grid .ag-row[row-id="${CSS.escape(highlightId)}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [highlightId]);

  useEffect(() => () => {
    window.clearTimeout(hideTimerRef.current);
    window.clearTimeout(touchTimerRef.current);
  }, []);

  useEffect(() => {
    const grid = gridContainerRef.current;
    const toolbar = grid?.closest(".explorer-table-panel")?.querySelector(".explorer-table-heading");
    if (!gridReady || !grid || !toolbar) return undefined;

    let frame = null;
    const updateHeaderOffset = () => {
      const viewport = grid.querySelector(".ag-grid-viewport");
      const pinnedTop = viewport?.querySelector(".ag-grid-pinned-top-rows");
      if (!viewport || !pinnedTop) return;
      const viewportRect = viewport.getBoundingClientRect();
      const headerHeight = pinnedTop.getBoundingClientRect().height;
      const offset = Math.max(
        0,
        Math.min(
          toolbar.getBoundingClientRect().bottom - viewportRect.top,
          viewportRect.height - headerHeight,
        ),
      );
      pinnedTop.style.setProperty("--explorer-sticky-offset", `${offset}px`);
    };
    const scheduleUpdate = () => {
      if (frame === null) frame = window.requestAnimationFrame(() => {
        frame = null;
        updateHeaderOffset();
      });
    };

    updateHeaderOffset();
    window.addEventListener("scroll", updateHeaderOffset, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    const resizeObserver = new ResizeObserver(scheduleUpdate);
    resizeObserver.observe(toolbar);
    resizeObserver.observe(grid);
    const mutationObserver = new MutationObserver(scheduleUpdate);
    mutationObserver.observe(grid, { childList: true, subtree: true });

    return () => {
      window.removeEventListener("scroll", updateHeaderOffset);
      window.removeEventListener("resize", scheduleUpdate);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [gridReady]);

  function cancelInsertOverlayHide() {
    window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = null;
  }

  function delayInsertOverlayHide() {
    cancelInsertOverlayHide();
    hideTimerRef.current = window.setTimeout(() => {
      setInsertOverlay(null);
      hideTimerRef.current = null;
    }, overlayHideDelayMs);
  }

  function showInsertOverlayForRow(rowElement, pointerType = "mouse") {
    const container = gridContainerRef.current;
    const rowId = rowElement?.getAttribute("row-id");
    const data = rowId ? gridRef.current?.api.getRowNode(rowId)?.data : null;
    const insertGap = insertGaps?.find((gap) => gap.above_id === data?.id);

    if (!insertGap || !rowElement || !container) {
      cancelInsertOverlayHide();
      window.clearTimeout(touchTimerRef.current);
      setInsertOverlay(null);
      return;
    }

    cancelInsertOverlayHide();
    const nextOverlay = {
      gap: insertGap,
      date: data.transaction_date,
      top: rowElement.getBoundingClientRect().bottom - container.getBoundingClientRect().top,
    };
    setInsertOverlay((current) =>
      current?.gap.above_id === insertGap.above_id && current.top === nextOverlay.top
        ? current
        : nextOverlay,
    );

    window.clearTimeout(touchTimerRef.current);
    touchTimerRef.current =
      pointerType === "touch"
        ? window.setTimeout(() => setInsertOverlay(null), 5000)
        : null;
  }

  function handlePointerMove(event) {
    if (event.target.closest?.(".explorer-insert-overlay")) {
      cancelInsertOverlayHide();
      return;
    }
    const rowElement = event.target.closest?.(".ag-row");
    if (!rowElement) {
      if (event.pointerType !== "touch") delayInsertOverlayHide();
      return;
    }
    showInsertOverlayForRow(rowElement, event.pointerType);
  }

  function handlePointerLeave(event) {
    if (event.pointerType === "touch") return;
    if (event.relatedTarget?.closest?.(".explorer-insert-overlay")) {
      cancelInsertOverlayHide();
      return;
    }
    delayInsertOverlayHide();
  }

  function handleInsertButtonPointerLeave(event) {
    if (event.relatedTarget?.closest?.(".ag-row")) {
      cancelInsertOverlayHide();
      return;
    }
    delayInsertOverlayHide();
  }

  const measureExpandedRow = useCallback((rowId, columnId) => {
    const api = gridRef.current?.api;
    const row = api?.getRowNode(rowId);
    const cell = gridContainerRef.current?.querySelector(
      `.ag-row[row-id="${CSS.escape(rowId)}"] [col-id="${CSS.escape(columnId)}"] .explorer-cell-content`,
    );
    if (!row || !cell) return;
    row.setRowHeight(Math.max(52, Math.ceil(cell.scrollHeight + 24)));
    api.onRowHeightChanged();
  }, []);

  function toggleCellExpansion(rowId, columnId, target) {
    if (!rowId || !columnId || columnId === "detail" || target?.closest?.("button")) return;
    if (expandedCell?.rowId === rowId && expandedCell?.columnId === columnId) {
      setExpandedCell(null);
      return;
    }
    const value = target?.closest?.(".ag-cell")?.querySelector(".explorer-cell-content");
    if (value && value.scrollWidth > value.clientWidth)
      setExpandedCell({ rowId, columnId });
  }

  function clearUnavailableExpansion(api) {
    if (!expandedCell) return;
    const row = api.getRowNode(expandedCell.rowId);
    const column = api.getColumn(expandedCell.columnId);
    if (row?.rowIndex != null && column?.isVisible()) return;
    api.getRowNode(expandedCell.rowId)?.setRowHeight(52);
    api.onRowHeightChanged();
    expandedCellRef.current = null;
    setExpandedCell(null);
  }

  useEffect(() => {
    const api = gridRef.current?.api;
    if (!api) return undefined;
    const previousExpandedCell = expandedCellRef.current;

    if (
      previousExpandedCell &&
      (!expandedCell ||
        previousExpandedCell.rowId !== expandedCell.rowId ||
        previousExpandedCell.columnId !== expandedCell.columnId)
    ) {
      api.getRowNode(previousExpandedCell.rowId)?.setRowHeight(52);
      api.onRowHeightChanged();
    }
    expandedCellRef.current = expandedCell;

    if (!expandedCell) return undefined;

    const frame = window.requestAnimationFrame(() =>
      measureExpandedRow(expandedCell.rowId, expandedCell.columnId),
    );
    return () => window.cancelAnimationFrame(frame);
  }, [expandedCell, rows, measureExpandedRow]);

  const moneyColumns = ["debit", "credit", "running_balance", "reported_balance"];
  const columns = [
    {
      colId: "detail",
      headerName: "Detail",
      pinned: "left",
      lockPosition: true,
      resizable: false,
      width: 82,
      suppressKeyboardEvent: ({ event }) => allowsNativeTab(event),
      cellRenderer: ({ data }) => {
        return (
          <div className="explorer-grid-row-actions">
            <button
              type="button"
              className="explorer-row-detail"
              aria-label={`Lihat detail ${data.description || "transaksi"}`}
              onClick={() => onDetail(data.id)}
            >
              Lihat <ChevronRight size={13} />
            </button>
          </div>
        );
      },
    },
    ...EXPLORER_COLUMNS.map(({ key, label }) => ({
      colId: key,
      headerName: label,
      hide: !visibleColumns.includes(key),
      minWidth: key === "description" ? 220 : 140,
      initialFlex: key === "description" ? 2 : 1,
      headerClass: moneyColumns.includes(key) ? "explorer-grid-header-money" : "",
      headerComponent: ExplorerGridHeader,
      headerComponentParams: {
        columnKey: key,
        filterValue: columnFilters[key] || "",
        onFilter: key === "running_balance" ? undefined : onColumnFilter,
        onSort,
        sortBy,
        sortOrder,
        sortable: sortableColumns.includes(key),
      },
      cellClass: [
        moneyColumns.includes(key) ? "explorer-grid-money" : "",
        key === "debit" ? "explorer-debit" : "",
        key === "credit" ? "explorer-credit" : "",
        key === "transaction_date" ? "explorer-cell-date" : "",
      ],
      cellClassRules: {
        "explorer-cell-expanded": ({ data, column }) =>
          expandedCell?.rowId === data.id && expandedCell?.columnId === column.getColId(),
      },
      cellStyle: ({ data }) =>
        key === "transaction_date" && data.origin_import_batch?.color
          ? { borderLeft: `3px solid ${data.origin_import_batch.color}` }
          : undefined,
      cellRenderer: ({ data }) => {
        let content;
        if (key === "transaction_date") content = formatDate(data.transaction_date);
        else if (key === "period")
          content = <span className="explorer-period-badge">{data.period}</span>;
        else if (key === "department") content = data.department?.name || "-";
        else if (key === "account") content = data.account?.code || "-";
        else if (key === "account_name") content = data.account?.name || "-";
        else if (key === "description")
          content = (
            <>
              {data.record_type === "opening_balance" && (
                <span className="explorer-opening-tag">Saldo Awal</span>
              )}
              {data.description || "-"}
            </>
          );
        else if (key === "running_balance") {
          const { text, reason } = formatRunningBalance(data);
          content = reason ? (
            <div className="d-flex flex-column justify-content-center text-end lh-sm">
              <span>{text}</span>
              <span className="small text-body-secondary text-wrap">{reason}</span>
            </div>
          ) : (
            text
          );
        } else if (moneyColumns.includes(key)) content = formatMoney(data[key]);
        else content = data[key] || "-";
        return (
          <div
            className="explorer-cell-content"
            onPointerEnter={(event) => {
              const element = event.currentTarget;
              if (!element.closest(".explorer-cell-expanded") && element.scrollWidth > element.clientWidth) {
                element.title = "Klik dua kali untuk melihat selengkapnya";
              } else {
                element.removeAttribute("title");
              }
            }}
            onDoubleClick={(event) => event.currentTarget.removeAttribute("title")}
          >
            {content}
          </div>
        );
      },
    })),
  ];

  function rememberColumns(event) {
    columnStateRef.current = event.api
      .getColumnState()
      .map(({ colId, width }) => ({ colId, width, flex: null }));
  }

  return (
    <div
      className="explorer-grid"
      ref={gridContainerRef}
      onPointerMove={handlePointerMove}
      onPointerDown={(event) => {
        if (event.target.closest?.(".explorer-insert-overlay")) {
          cancelInsertOverlayHide();
          return;
        }
        if (event.pointerType !== "touch") return;
        showInsertOverlayForRow(event.target.closest?.(".ag-row"), event.pointerType);
      }}
      onPointerLeave={handlePointerLeave}
    >
      {insertOverlay && (
        <div className="explorer-insert-overlay" style={{ top: insertOverlay.top }}>
          <ExplorerInsertButton
            gap={insertOverlay.gap}
            date={insertOverlay.date}
            onInsert={onInsert}
            onPointerLeave={handleInsertButtonPointerLeave}
          />
        </div>
      )}
      <AgGridReact
        ref={gridRef}
        theme={theme}
        rowData={rows}
        columnDefs={columns}
        defaultColDef={{ sortable: false, resizable: true }}
        getRowId={({ data }) => data.id}
        rowClassRules={{
          "explorer-grid-opening": ({ data }) => data.record_type === "opening_balance",
          "explorer-grid-new": ({ data }) => data.id === highlightId,
        }}
        onCellFocused={(event) => {
          if (!Number.isInteger(event.rowIndex)) return;
          const row = event.api.getDisplayedRowAtIndex(event.rowIndex);
          if (!row?.data) return;
          const rowElement = document.querySelector(
            `.explorer-grid .ag-row[row-id="${CSS.escape(row.data.id)}"]`,
          );
          if (rowElement) showInsertOverlayForRow(rowElement);
        }}
        onCellDoubleClicked={({ event, data, column }) =>
          toggleCellExpansion(data?.id, column.getColId(), event.target)
        }
        onCellKeyDown={({ event, data, column }) => {
          if (!data || event.target.closest?.("button")) return;
          if (!["Enter", " "].includes(event.key)) return;
          const isExpanded =
            expandedCell?.rowId === data.id && expandedCell?.columnId === column.getColId();
          const cell = event.target.closest?.(".ag-cell")?.querySelector(".explorer-cell-content");
          if (isExpanded || (cell && cell.scrollWidth > cell.clientWidth)) {
            event.preventDefault();
            event.stopPropagation();
            toggleCellExpansion(data.id, column.getColId(), event.target);
          }
        }}
        domLayout="autoHeight"
        overlayNoRowsTemplate="<span>Tidak ada transaksi yang cocok dengan filter.</span>"
        maintainColumnOrder
        onGridReady={(event) => {
          if (columnStateRef.current)
            event.api.applyColumnState({ state: columnStateRef.current, applyOrder: true });
          setGridReady(true);
          if (highlightId) requestAnimationFrame(() => {
            const node = event.api.getRowNode(highlightId);
            if (node) {
              event.api.ensureIndexVisible(node.rowIndex, "middle");
              document.querySelector(`.explorer-grid .ag-row[row-id="${CSS.escape(highlightId)}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
            }
          });
        }}
        onColumnMoved={(event) => {
          if (event.finished && event.source === "uiColumnMoved") rememberColumns(event);
        }}
        onColumnResized={(event) => {
          if (event.finished && event.source === "uiColumnResized") {
            rememberColumns(event);
            if (expandedCell)
              window.requestAnimationFrame(() =>
                measureExpandedRow(expandedCell.rowId, expandedCell.columnId),
              );
          }
        }}
        onRowDataUpdated={(event) => clearUnavailableExpansion(event.api)}
        onDisplayedColumnsChanged={(event) => clearUnavailableExpansion(event.api)}
        onGridSizeChanged={() => {
          if (expandedCell)
            window.requestAnimationFrame(() =>
              measureExpandedRow(expandedCell.rowId, expandedCell.columnId),
            );
        }}
      />
    </div>
  );
}
