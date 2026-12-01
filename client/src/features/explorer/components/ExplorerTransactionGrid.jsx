import { AllCommunityModule, ModuleRegistry, themeQuartz } from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { ChevronRight } from "lucide-react";
import { useEffect, useRef } from "react";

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
      cellRenderer: ({ data }) => (
        <div className="explorer-grid-row-actions">
        <button
          type="button"
          className="explorer-row-detail"
          aria-label={`Lihat detail ${data.description || "transaksi"}`}
          onClick={() => onDetail(data.id)}
        >
          Lihat <ChevronRight size={13} />
        </button>
        {insertGaps?.find((gap) => gap.above_id === data.id) && (
          <ExplorerInsertButton gap={insertGaps.find((gap) => gap.above_id === data.id)} date={data.transaction_date} onInsert={onInsert} />
        )}
        </div>
      ),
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
    <div className="explorer-grid">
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
