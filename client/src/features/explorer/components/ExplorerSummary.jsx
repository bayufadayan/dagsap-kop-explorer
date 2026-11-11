import "./ExplorerSummary.css";

import { formatMoney } from "../helper/explorerFormat";

export default function ExplorerSummary({
  summary,
  balanceSummary,
  loading,
  primaryLabel = "Mutasi bersih transaksi",
  primaryValue,
}) {
  const displayedPrimaryValue =
    primaryValue === undefined ? (summary?.net_movement ?? "0.00") : primaryValue;
  const supportingItems = [
    {
      label: "Debet transaksi",
      value: formatMoney(summary?.total_debit ?? "0.00"),
    },
    {
      label: "Kredit transaksi",
      value: formatMoney(summary?.total_credit ?? "0.00"),
    },
    {
      label: "Jumlah transaksi",
      value: (summary?.transaction_count ?? 0).toLocaleString("id-ID"),
    },
  ];
  const hasBalances =
    balanceSummary?.opening_balance != null || balanceSummary?.ending_balance != null;

  return (
    <section
      className="explorer-summary"
      aria-label="Ringkasan transaksi dan saldo laporan"
      aria-busy={loading}
    >
      <div className="explorer-summary-primary">
        <span>{primaryLabel}</span>
        <strong className={loading ? "explorer-summary-loading" : ""}>
          {loading
            ? "Menghitung..."
            : displayedPrimaryValue == null
              ? "-"
              : formatMoney(displayedPrimaryValue)}
        </strong>
      </div>
      <dl className="explorer-summary-list">
        {supportingItems.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd className={loading ? "explorer-summary-loading" : ""}>
              {loading ? "Memuat..." : item.value}
            </dd>
          </div>
        ))}
      </dl>
      {hasBalances && (
        <dl className="explorer-summary-balances" aria-label="Saldo laporan">
          <div>
            <dt>Saldo awal</dt>
            <dd className={loading ? "explorer-summary-loading" : ""}>
              {loading
                ? "Memuat..."
                : balanceSummary.opening_balance == null
                  ? "Tidak tersedia"
                  : formatMoney(balanceSummary.opening_balance)}
            </dd>
          </div>
          <div>
            <dt>{balanceSummary.ending_label || "Saldo akhir"}</dt>
            <dd className={loading ? "explorer-summary-loading" : ""}>
              {loading
                ? "Memuat..."
                : balanceSummary.ending_balance == null
                  ? "Tidak tersedia"
                  : formatMoney(balanceSummary.ending_balance)}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}
