import "./ExplorerSummary.css";

import { ArrowDownLeft, ArrowUpRight, ClipboardList, Wallet } from "lucide-react";

import { formatMoney } from "../helper/explorerFormat";

export default function ExplorerSummary({ summary, loading }) {
  const items = [
    {
      label: "Jumlah Transaksi",
      value: (summary?.transaction_count ?? 0).toLocaleString("id-ID"),
      icon: ClipboardList,
    },
    {
      label: "Total Debet",
      value: formatMoney(summary?.total_debit ?? "0.00"),
      icon: ArrowDownLeft,
    },
    {
      label: "Total Kredit",
      value: formatMoney(summary?.total_credit ?? "0.00"),
      icon: ArrowUpRight,
    },
    { label: "Mutasi Bersih", value: formatMoney(summary?.net_movement ?? "0.00"), icon: Wallet },
  ];
  return (
    <section className="explorer-summary-grid" aria-label="Ringkasan transaksi" aria-busy={loading}>
      {items.map((item) => (
        <div className="explorer-summary-card" key={item.label}>
          <div className="explorer-summary-label">
            <span>{item.label}</span>
            <item.icon size={16} />
          </div>
          <strong className={loading ? "explorer-summary-loading" : ""}>
            {loading ? "Memuat..." : item.value}
          </strong>
        </div>
      ))}
    </section>
  );
}
