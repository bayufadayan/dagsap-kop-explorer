import {
  CellStyleModule,
  ClientSideRowModelModule,
  ColumnAutoSizeModule,
  NumberFilterModule,
  PaginationModule,
  QuickFilterModule,
  RenderApiModule,
  TextFilterModule,
  themeQuartz,
  TooltipModule,
  ValidationModule,
} from "ag-grid-community";

export const KOP_GRID_MODULES = [
  ClientSideRowModelModule,
  PaginationModule,
  QuickFilterModule,
  TextFilterModule,
  NumberFilterModule,
  ColumnAutoSizeModule,
  TooltipModule,
  CellStyleModule,
  RenderApiModule,
  ...(import.meta.env.DEV ? [ValidationModule] : []),
];
export const KOP_PAGE_SIZE_OPTIONS = [20, 50, 100];
export const DEFAULT_KOP_PAGE_SIZE = 50;

const gridLine = {
  style: "solid",
  width: 1,
  color: "var(--color-data-grid)",
};

export const kopGridTheme = themeQuartz.withParams({
  accentColor: "var(--color-green)",
  backgroundColor: "var(--color-surface-solid)",
  borderColor: "var(--color-data-border)",
  browserColorScheme: "light",
  cellHorizontalPadding: 12,
  columnBorder: gridLine,
  fontFamily: "Inter, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  fontSize: 12,
  foregroundColor: "var(--color-data-text)",
  headerBackgroundColor: "var(--color-data-header)",
  headerColumnBorder: gridLine,
  headerFontSize: 12,
  headerFontWeight: 650,
  headerHeight: 44,
  headerRowBorder: gridLine,
  headerTextColor: "var(--color-ink)",
  oddRowBackgroundColor: "var(--color-surface-solid)",
  pinnedColumnBorder: {
    ...gridLine,
    color: "var(--color-data-border)",
  },
  rowBorder: gridLine,
  rowHeight: 42,
  rowHoverColor: "var(--color-green-soft)",
  wrapperBorder: false,
  wrapperBorderRadius: 0,
});

const formatRupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function formatAmount({ value }) {
  if (value === 0) {
    return "-";
  }

  return formatRupiah.format(value);
}

function formatBalance({ value }) {
  return formatRupiah.format(value);
}

function getAmountCellClass({ value }) {
  const classes = ["kop-data-grid__numeric-cell"];

  if (value === 0) {
    classes.push("kop-data-grid__empty-amount");
  }

  return classes;
}

const pinnedColumn = {
  pinned: "left",
  lockPinned: true,
};

export const kopColumnDefinitions = [
  {
    ...pinnedColumn,
    field: "date",
    headerName: "Tanggal",
    width: 92,
  },
  {
    ...pinnedColumn,
    field: "pic",
    headerName: "PIC",
    width: 84,
  },
  {
    ...pinnedColumn,
    field: "department",
    headerName: "Departemen",
    width: 104,
  },
  {
    ...pinnedColumn,
    field: "accountNumber",
    headerName: "No. Akun",
    width: 110,
  },
  {
    field: "accountName",
    headerName: "Nama Akun",
    width: 124,
  },
  {
    field: "description",
    headerName: "Keterangan",
    minWidth: 320,
    flex: 1,
    tooltipField: "description",
  },
  {
    field: "referenceNumber",
    headerName: "Reference No.",
    width: 164,
    tooltipField: "referenceNumber",
  },
  {
    field: "debit",
    headerName: "Debet",
    width: 108,
    headerClass: "kop-data-grid__numeric-header",
    cellClass: getAmountCellClass,
    valueFormatter: formatAmount,
  },
  {
    field: "credit",
    headerName: "Kredit",
    width: 108,
    headerClass: "kop-data-grid__numeric-header",
    cellClass: getAmountCellClass,
    valueFormatter: formatAmount,
  },
  {
    field: "balance",
    headerName: "Saldo",
    width: 118,
    headerClass: "kop-data-grid__numeric-header",
    cellClass: "kop-data-grid__numeric-cell",
    valueFormatter: formatBalance,
  },
  {
    field: "period",
    headerName: "Periode",
    width: 84,
  },
];

export const defaultKopColumnDefinition = {
  filter: true,
  minWidth: 72,
  resizable: true,
  sortable: true,
};

export function getKopRowId({ data }) {
  return String(data.id);
}
