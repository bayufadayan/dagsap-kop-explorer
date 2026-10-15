import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { getTransactionDetail } from "../api/explorerApi";
import { formatDate, formatMoney, getApiErrorMessage, formatReport } from "../helper/explorerFormat";
import "./ExplorerDetailModal.css";

export default function ExplorerDetailModal({ transactionId, onClose }) {
  const { data, isPending, error } = useQuery({ queryKey: ["transaction-detail", transactionId], queryFn: () => getTransactionDetail(transactionId), enabled: Boolean(transactionId) });
  useEffect(() => {
    function handleKeyDown(event) { if (event.key === "Escape") onClose(); }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="explorer-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="explorer-modal-card" role="dialog" aria-modal="true" aria-labelledby="explorer-detail-title">
        <header className="explorer-modal-header"><div><div className="small text-secondary">Rincian Data Explorer</div><h2 id="explorer-detail-title">Detail Transaksi</h2></div><button className="btn btn-sm explorer-modal-close" onClick={onClose} aria-label="Tutup detail"><X size={20}/></button></header>
        {isPending ? <p className="explorer-modal-message">Memuat detail...</p> : error ? <p className="explorer-modal-message text-danger">{getApiErrorMessage(error)}</p> : data && <div className="explorer-modal-body">
          {data.record_type === "opening_balance" && <div className="explorer-modal-note">Record Saldo Awal — tidak termasuk total debet atau kredit operasional.</div>}
          <div className="explorer-detail-grid">
            <div><span>Laporan</span><strong>{formatReport(data.report.month, data.report.year)}</strong></div>
            <div><span>Tanggal</span><strong>{formatDate(data.transaction_date)}</strong></div>
            <div><span>Periode</span><strong>{data.period}</strong></div>
            <div><span>PIC</span><strong>{data.pic_name || "—"}</strong></div>
            <div><span>Departemen</span><strong>{data.department?.name || "—"}</strong></div>
            <div><span>Akun</span><strong>{data.account ? `${data.account.code} — ${data.account.name}` : "—"}</strong></div>
            <div className="explorer-detail-span"><span>Keterangan</span><strong>{data.description}</strong></div>
            <div className="explorer-detail-span"><span>Nomor Referensi</span><strong>{data.reference_no || "—"}</strong></div>
          </div>
          <div className="explorer-modal-money"><div><span>Debet</span><strong>{formatMoney(data.debit)}</strong></div><div><span>Kredit</span><strong>{formatMoney(data.credit)}</strong></div><div><span>Saldo tercatat di Excel</span><strong>{formatMoney(data.reported_balance)}</strong></div></div>
          <div className="explorer-modal-meta">Versi {data.version} · {data.origin_import_batch ? `Asal: ${data.origin_import_batch.label}` : "Input manual"}</div>
        </div>}
        <footer className="explorer-modal-footer"><button className="btn btn-sm btn-outline-secondary" onClick={onClose}>Tutup</button></footer>
      </section>
    </div>
  );
}
