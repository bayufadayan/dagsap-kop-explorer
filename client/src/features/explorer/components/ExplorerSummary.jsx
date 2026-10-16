import "./ExplorerSummary.css";

import { formatMoney } from "../helper/explorerFormat";

export default function ExplorerSummary({ summary, loading }) {
  const supportingItems = [
    {
      label: "Transaksi",
      value: (summary?.transaction_count ?? 0).toLocaleString("id-ID"),
    },
    {
      label: "Total Debet",
      value: formatMoney(summary?.total_debit ?? "0.00"),
    },
    {
      label: "Total Kredit",
      value: formatMoney(summary?.total_credit ?? "0.00"),
    },
  ];

  return (
    <section className="explorer-summary" aria-label="Ringkasan transaksi" aria-busy={loading}>
      <div className="explorer-summary-primary">
        <span>Mutasi bersih</span>
        <strong className={loading ? "explorer-summary-loading" : ""}>
          {loading ? "Menghitung..." : formatMoney(summary?.net_movement ?? "0.00")}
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
    </section>
  );
}
