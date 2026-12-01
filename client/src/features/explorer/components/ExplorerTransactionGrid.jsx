import { AllCommunityModule, ModuleRegistry, themeQuartz } from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { EXPLORER_COLUMNS } from "../../views/helper/viewsColumns";
import { formatDate, formatMoney, formatRunningBalance } from "../helper/explorerFormat";
import { allowsNativeTab } from "../helper/transactionInsertion";
import ExplorerGridHeader from "./ExplorerGridHeader";
import ExplorerInsertButton from "./ExplorerInsertButton";

ModuleRegistry.registerModules([AllCommunityModule]);

const theme = themeQuartz.withParams({
  fontFamily: "inherit",
  fontSize: 12,
  backgroundColor: "#ffffff",
  foregroundColor: "#26382f",
  headerBackgroundColor: "#e7ece8",
  headerTextColor: "#34473b",
  borderColor: "#b0bdb4",
  rowHoverColor: "#eef4ef",
  headerHeight: 46,
  rowHeight: 69,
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
      cellStyle: ({ data }) =>
        key === "transaction_date" && data.origin_import_batch?.color
          ? { borderLeft: `3px solid ${data.origin_import_batch.color}` }
          : undefined,
      cellRenderer: ({ data }) => {
        if (key === "transaction_date") return formatDate(data.transaction_date);
        if (key === "period") return <span className="explorer-period-badge">{data.period}</span>;
        if (key === "department") return data.department?.name || "-";
        if (key === "account") return data.account?.code || "-";
        if (key === "description")
          return (
            <>
              {data.record_type === "opening_balance" && (
                <span className="explorer-opening-tag">Saldo Awal</span>
              )}
              {data.description || "-"}
            </>
          );
        if (key === "running_balance") {
          const { text, reason } = formatRunningBalance(data);
          if (!reason) return text;
          return (
            <div className="d-flex flex-column justify-content-center h-100 text-end lh-sm">
              <span>{text}</span>
              <span className="small text-body-secondary text-wrap">{reason}</span>
            </div>
          );
        }
        if (moneyColumns.includes(key)) return formatMoney(data[key]);
        return data[key] || "-";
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
        domLayout="autoHeight"
        overlayNoRowsTemplate="<span>Tidak ada transaksi yang cocok dengan filter.</span>"
        maintainColumnOrder
        onGridReady={(event) => {
          if (columnStateRef.current)
            event.api.applyColumnState({ state: columnStateRef.current, applyOrder: true });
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
          if (event.finished && event.source === "uiColumnResized") rememberColumns(event);
        }}
      />
    </div>
  );
}
