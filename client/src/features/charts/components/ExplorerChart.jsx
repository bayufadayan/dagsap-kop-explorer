import "./ExplorerChart.css";

import { ArrowRight, BarChart3, ChevronLeft, ChevronRight, Info, RefreshCw } from "lucide-react";
import { useState } from "react";

import { formatMoney } from "../../explorer/helper/explorerFormat";
import { chartBarWidth, chartCents, chartMax, chartMonthLabel } from "../helper/chartNumbers";

export default function ExplorerChart({
  data,
  loading,
  fetching,
  error,
  onRetry,
  dimension,
  metric,
  onDimensionChange,
  onMetricChange,
  onDrilldown,
  local = false,
}) {
  const [page, setPage] = useState(1);
  const groups = data?.groups || [];
  const PAGE_SIZE = 12;
  const sorted = [...groups].sort((a, b) => {
    if (dimension === "month") return a.key.localeCompare(b.key);
    if (dimension === "period") return a.label.localeCompare(b.label, "id-ID");
    const selectedMetric = metric === "compare" ? "total_credit" : metric;
    const first = chartCents(a[selectedMetric]);
    const second = chartCents(b[selectedMetric]);
    const firstMagnitude = first < 0n ? -first : first;
    const secondMagnitude = second < 0n ? -second : second;
    return firstMagnitude === secondMagnitude
      ? a.label.localeCompare(b.label, "id-ID")
      : firstMagnitude > secondMagnitude
        ? -1
        : 1;
  });
  const maxPage = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const activePage = Math.min(page, maxPage);
  const visible = sorted.slice((activePage - 1) * PAGE_SIZE, activePage * PAGE_SIZE);
  const maximum = chartMax(sorted, metric);
  const dimensions = [
    { value: "month", label: "Bulan Transaksi" },
    { value: "period", label: "Periode" },
    { value: "department", label: "Departemen" },
    { value: "account", label: "Akun" },
  ];
  const metrics = [
    { value: "compare", label: "Debet & Kredit" },
    { value: "total_debit", label: "Debet" },
    { value: "total_credit", label: "Kredit" },
    { value: "net_movement", label: "Mutasi Bersih" },
  ];
  const fields = metric === "compare" ? ["total_debit", "total_credit"] : [metric];
  const labels = { total_debit: "Debet", total_credit: "Kredit", net_movement: "Mutasi" };

  function changeDimension(value) {
    onDimensionChange(value);
    setPage(1);
  }

  function changeMetric(value) {
    onMetricChange(value);
    setPage(1);
  }

  return (
    <section className="kop-chart" aria-label="Grafik Data Explorer">
      <header className="kop-chart-header">
        <div>
          <div className="kop-chart-eyebrow">
            <BarChart3 size={15} /> ANALISIS TRANSAKSI
          </div>
          <h2>Grafik Data Explorer</h2>
          <p>Agregasi semua transaksi yang lolos filter, bukan hanya baris pada halaman tabel.</p>
        </div>
        <span className="kop-chart-live">
          {!local && <span />} {local ? "Data Excel sementara" : "Live dari MySQL"}
        </span>
      </header>
      <div className="kop-chart-controls">
        <label>
          Kelompokkan menurut
          <select
            aria-label="Kelompokkan grafik"
            value={dimension}
            onChange={(event) => changeDimension(event.target.value)}
          >
            {dimensions.map((option) => (
              <option value={option.value} key={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tampilkan nominal
          <select
            aria-label="Pilih metrik grafik"
            value={metric}
            onChange={(event) => changeMetric(event.target.value)}
          >
            {metrics.map((option) => (
              <option value={option.value} key={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <span className="kop-chart-hint">
          <Info size={15} /> Saldo awal tidak dijumlahkan
        </span>
      </div>
      {error && (
        <div className="alert alert-warning m-3" role="alert">
          Grafik gagal dimuat: {error}{" "}
          <button type="button" className="btn btn-sm btn-outline-secondary ms-2" onClick={onRetry}>
            <RefreshCw size={14} /> Muat ulang
          </button>
        </div>
      )}
      {loading && <div className="kop-chart-empty">Menghitung grafik...</div>}
      {!loading && !error && sorted.length === 0 && (
        <div className="kop-chart-empty">
          <BarChart3 size={30} /> Belum ada transaksi yang cocok dengan filter ini.
        </div>
      )}
      {!loading && !error && sorted.length > 0 && (
        <>
          <div className="kop-chart-guide">
            <span>
              {groups.length} kelompok · {fetching ? "Memperbarui..." : "Data terkini"}
            </span>
            <span className="kop-chart-legend">
              {fields.map((field) => (
                <span key={field} className={`kop-chart-legend-${field}`}>
                  {labels[field]}
                </span>
              ))}
            </span>
            <span>
              Klik batang untuk melihat transaksinya <ArrowRight size={14} />
            </span>
          </div>
          <div className="kop-chart-rows">
            {visible.map((group) => {
              const name = dimension === "month" ? chartMonthLabel(group.key) : group.label;
              return (
                <div className="kop-chart-row" key={group.key}>
                  <button
                    type="button"
                    className="kop-chart-label"
                    title={group.drilldown ? `Filter transaksi: ${name}` : name}
                    onClick={() => group.drilldown && onDrilldown(group.drilldown)}
                    disabled={!group.drilldown}
                  >
                    <span>{name}</span>
                    <small>{group.count.toLocaleString("id-ID")} transaksi</small>
                    {group.drilldown && <ArrowRight size={14} />}
                  </button>
                  <div className="kop-chart-series">
                    {fields.map((field) => {
                      const width = chartBarWidth(group[field], maximum);
                      const negative = field === "net_movement" && chartCents(group[field]) < 0n;
                      return (
                        <div
                          className="kop-chart-line"
                          key={field}
                          title={`${name}: ${labels[field]} ${formatMoney(group[field])}`}
                        >
                          <button
                            type="button"
                            className="kop-chart-track"
                            disabled={!group.drilldown}
                            aria-label={`Filter ${name}, ${labels[field]} ${formatMoney(group[field])}`}
                            onClick={() => group.drilldown && onDrilldown(group.drilldown)}
                          >
                            <span
                              className={`kop-chart-bar ${field} ${negative ? "negative" : ""}`}
                              style={{ width: `${width}%` }}
                            />
                          </button>
                          <span className={`kop-chart-value ${negative ? "negative" : ""}`}>
                            {formatMoney(group[field])}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="kop-chart-footer">
            <span>
              {(activePage - 1) * PAGE_SIZE + 1}–{Math.min(activePage * PAGE_SIZE, sorted.length)}{" "}
              dari {sorted.length} kelompok
            </span>
            <div>
              <button
                type="button"
                aria-label="Kelompok sebelumnya"
                disabled={activePage === 1}
                onClick={() => setPage(activePage - 1)}
              >
                <ChevronLeft size={17} />
              </button>
              <span>
                {activePage}/{maxPage}
              </span>
              <button
                type="button"
                aria-label="Kelompok berikutnya"
                disabled={activePage >= maxPage}
                onClick={() => setPage(activePage + 1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </>
      )}
      <p className="kop-chart-footnote">
        Grafik menampilkan total Debet/Kredit dan mutasi dari transaksi aktif saja. Kolom Saldo
        Excel bukan saldo hasil grafik.
      </p>
    </section>
  );
}
