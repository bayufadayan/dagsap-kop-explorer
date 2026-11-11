import "./ExplorerPivot.css";

import { ChevronDown, ChevronRight, Grid2X2, Info, RefreshCw } from "lucide-react";
import { Fragment, useEffect, useState } from "react";

import { formatMoney } from "../../explorer/helper/explorerFormat";
import ExplorerPivotDetails from "./ExplorerPivotDetails";

export default function ExplorerPivot({
  filters,
  data,
  loading,
  fetching,
  error,
  onRetry,
  rowDimension,
  columnDimension,
  metric,
  onRowChange,
  onColumnChange,
  onMetricChange,
  onDrilldown,
  getLocalDetails,
}) {
  const dimensions = [
    { value: "date", label: "Tanggal transaksi" },
    { value: "month", label: "Bulan transaksi" },
    { value: "period", label: "Periode" },
    { value: "department", label: "Departemen" },
    { value: "account", label: "Akun" },
  ];
  const metrics = [
    { value: "total_debit", label: "Total Debet" },
    { value: "total_credit", label: "Total Kredit" },
    { value: "net_movement", label: "Mutasi Bersih" },
    { value: "count", label: "Jumlah Transaksi" },
  ];
  const [expanded, setExpanded] = useState(null);
  const filterKey = JSON.stringify(filters);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExpanded(null);
  }, [rowDimension, columnDimension, filterKey]);
  const rows = data?.rows || [];
  const columns = data?.columns || [];
  const cells = new Map(
    (data?.cells || []).map((cell) => [`${cell.row_key}\u0000${cell.column_key}`, cell]),
  );
  const empty = { count: 0, total_debit: "0.00", total_credit: "0.00", net_movement: "0.00" };
  const valueLabel = (item) =>
    metric === "count"
      ? Number(item?.count || 0).toLocaleString("id-ID")
      : formatMoney(item?.[metric] ?? "0.00");
  const hasDrilldown = (row, column) => Boolean(row?.drilldown || column?.drilldown);

  function selectRow(value) {
    onRowChange(value);
  }

  function combinedDrilldown(row, column) {
    const first = row?.drilldown || {};
    const second = column?.drilldown || {};
    if (!hasDrilldown(row, column)) return null;
    const merged = { ...first, ...second };
    if (first.date_from && second.date_from)
      merged.date_from = first.date_from > second.date_from ? first.date_from : second.date_from;
    if (first.date_to && second.date_to)
      merged.date_to = first.date_to < second.date_to ? first.date_to : second.date_to;
    return merged;
  }

  function toggleDetails(row, column = null) {
    const key = `${row.key}\u0000${column?.key || ""}\u0000${column ? "cell" : "row"}`;
    setExpanded((previous) => (previous?.key === key ? null : { key, row, column }));
  }

  return (
    <section className="kop-pivot" aria-label="Pivot Data Explorer">
      <header className="kop-pivot-header">
        <div>
          <div className="kop-pivot-eyebrow">
            <Grid2X2 size={15} /> ANALISIS TRANSAKSI
          </div>
          <h2>Pivot Data Explorer</h2>
          <p>
            Kelompokkan transaksi berdasarkan tanggal, departemen atau akun. Buka rincian untuk
            melihat penggunaannya.
          </p>
        </div>
        <span className="kop-pivot-live">
          {!getLocalDetails && <span />}{" "}
          {getLocalDetails ? "Data Excel sementara" : "Live dari MySQL"}
        </span>
      </header>
      <div className="kop-pivot-controls">
        <label>
          Baris
          <select
            aria-label="Kelompok baris Pivot"
            value={rowDimension}
            onChange={(event) => selectRow(event.target.value)}
          >
            {dimensions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kolom
          <select
            aria-label="Kelompok kolom Pivot"
            value={columnDimension}
            onChange={(event) => onColumnChange(event.target.value)}
          >
            <option value="none">Tanpa kelompok kolom</option>
            {dimensions.map((item) => (
              <option key={item.value} value={item.value} disabled={item.value === rowDimension}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Agregasi
          <select
            aria-label="Metrik Pivot"
            value={metric}
            onChange={(event) => onMetricChange(event.target.value)}
          >
            {metrics.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <span className="kop-pivot-hint">
          <Info size={15} /> Tidak menghitung saldo awal
        </span>
      </div>
      {error && (
        <div className="alert alert-warning m-3" role="alert">
          Pivot gagal dimuat: {error}{" "}
          <button type="button" className="btn btn-sm btn-outline-secondary ms-2" onClick={onRetry}>
            <RefreshCw size={14} /> Muat ulang
          </button>
        </div>
      )}
      {loading && <div className="kop-pivot-empty">Menghitung Pivot...</div>}
      {!loading && !error && rows.length === 0 && (
        <div className="kop-pivot-empty">
          <Grid2X2 size={30} /> Tidak ada transaksi yang cocok dengan filter.
        </div>
      )}
      {!loading && !error && rows.length > 0 && (
        <>
          <div className="kop-pivot-guide">
            <span>
              {rows.length} baris · {columns.length} kolom ·{" "}
              {fetching ? "Memperbarui..." : "Data terkini"}
            </span>
            <span>Klik tanggal, baris, atau sel untuk membuka keterangan transaksi</span>
          </div>
          <div
            className="kop-pivot-scroll"
            tabIndex={0}
            aria-label="Tabel silang Pivot, dapat digulir horizontal"
          >
            <table className="kop-pivot-table">
              <thead>
                <tr>
                  <th scope="col" className="kop-pivot-row-label">
                    {dimensions.find((item) => item.value === rowDimension)?.label || "Kelompok"}
                  </th>
                  {columns.map((column) => (
                    <th scope="col" key={column.key} title={column.label}>
                      {column.label}
                    </th>
                  ))}
                  <th scope="col" className="kop-pivot-total-head">
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <Fragment key={row.key}>
                    <tr>
                      <th scope="row" title={row.label}>
                        <button
                          className="kop-pivot-row-toggle"
                          type="button"
                          aria-expanded={expanded?.key === `${row.key}\u0000\u0000row`}
                          onClick={() => toggleDetails(row)}
                        >
                          {expanded?.key === `${row.key}\u0000\u0000row` ? (
                            <ChevronDown size={15} />
                          ) : (
                            <ChevronRight size={15} />
                          )}
                          <span>{row.label}</span>
                        </button>
                      </th>
                      {columns.map((column) => {
                        const cell = cells.get(`${row.key}\u0000${column.key}`) || empty;
                        const selected =
                          expanded?.key === `${row.key}\u0000${column.key}\u0000cell`;
                        return (
                          <td key={column.key}>
                            <button
                              className={`kop-pivot-cell ${selected ? "kop-pivot-cell-active" : ""}`}
                              type="button"
                              disabled={!cell.count}
                              aria-expanded={selected}
                              title={
                                cell.count
                                  ? `Buka rincian ${cell.count} transaksi`
                                  : "Tidak ada transaksi"
                              }
                              onClick={() => toggleDetails(row, column)}
                            >
                              {valueLabel(cell)}
                            </button>
                          </td>
                        );
                      })}
                      <td className="kop-pivot-subtotal">
                        <button
                          className="kop-pivot-cell"
                          type="button"
                          onClick={() => toggleDetails(row)}
                          title="Buka seluruh transaksi di kelompok ini"
                        >
                          {valueLabel(data.row_totals?.[row.key] || empty)}
                        </button>
                      </td>
                    </tr>
                    {expanded?.row.key === row.key && (
                      <tr className="kop-pivot-expanded-row">
                        <td colSpan={columns.length + 2}>
                          <ExplorerPivotDetails
                            key={expanded.key}
                            filters={filters}
                            rowDimension={rowDimension}
                            rowKey={row.key}
                            columnDimension={expanded.column ? columnDimension : "none"}
                            columnKey={expanded.column?.key || ""}
                            title={
                              expanded.column
                                ? `${row.label} · ${expanded.column.label}`
                                : row.label
                            }
                            drilldown={combinedDrilldown(row, expanded.column)}
                            onDrilldown={onDrilldown}
                            getLocalDetails={getLocalDetails}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Grand Total</th>
                  {columns.map((column) => (
                    <td key={column.key}>
                      {valueLabel(data.column_totals?.[column.key] || empty)}
                    </td>
                  ))}
                  <td className="kop-pivot-grand-total">{valueLabel(data.grand_total || empty)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
      <p className="kop-pivot-footnote">
        Subtotal dan grand total menggunakan nominal desimal presisi. Nilai saldo Excel tidak
        dijumlahkan sebagai transaksi.
      </p>
    </section>
  );
}
