import "./KasbonPage.css";
import "../home/ManagementPage.css";

import { useEffect, useRef, useState } from "react";

import api from "../../api/client";
import ExplorerDetailModal from "../explorer/components/ExplorerDetailModal";
import { formatDate, formatMoney, formatMoneyInput, getApiErrorMessage, parseMoneyInput } from "../explorer/helper/explorerFormat";

export default function KasbonPage({ user }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ rows: [], total: 0 });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [action, setAction] = useState(null);
  const [detail, setDetail] = useState(null);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef(null);
  const canEdit = user.permissions?.includes("transactions.edit");

  useEffect(() => {
    let active = true;
    api.get("/kasbons", { params: { page, limit: 30 } }).then((response) => {
      if (active) { setData(response.data.data); setError(""); }
    }).catch((err) => { if (active) setError(getApiErrorMessage(err)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, revision]);

  useEffect(() => {
    if (!action) return undefined;
    const previous = document.activeElement;
    dialogRef.current?.querySelector("input")?.focus();
    function onKeyDown(event) {
      if (event.key === "Escape" && !busy) setAction(null);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("keydown", onKeyDown); previous?.focus(); };
  }, [action, busy]);

  function openAction(row, type) {
    setError("");
    setAction({ row, type });
    setAmount(type === "amount" ? row.amount : row.realized_amount || "");
    setReference(row.reference_no || "");
    setDate(row.realized_at || new Date().toLocaleDateString("en-CA"));
    setReason("");
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const payload = { amount, expected_version: action.row.version, reason: reason.trim() };
    try {
      if (action.type === "amount") await api.patch(`/kasbons/${action.row.id}/amount`, payload);
      else {
        payload.realized_at = date;
        payload.reference_no = reference.trim();
        if (action.type === "release") await api.post(`/kasbons/${action.row.id}/release`, payload);
        else await api.patch(`/kasbons/${action.row.id}/realization`, payload);
      }
      setAction(null);
      setRevision((value) => value + 1);
    } catch (err) { setError(getApiErrorMessage(err)); }
    finally { setBusy(false); }
  }

  return (
    <main className="management-page workspace-canvas">
      <div className="management-page-inner kasbon-page">
        <a className="management-page-back" href="/">← Kembali ke Kas Operasional DEE</a>
        <header><h1>Kasbon</h1><p>Catat dan pantau realisasi kasbon dari transaksi KOP.</p></header>
        {error && <p role="alert" className="text-danger">{error}</p>}
        {loading ? <p>Memuat kasbon...</p> : !data.rows.length ? <p>Belum ada kasbon pada halaman ini.</p> : (
          <div className="kasbon-table-wrap"><table className="table table-sm align-middle kasbon-table">
            <thead><tr><th>No.</th><th>PIC</th><th>Divisi</th><th>No. kasbon</th><th>Keterangan</th><th>Tanggal kasbon</th><th>Jumlah kasbon</th><th>Tanggal realisasi</th><th>No. voucher</th><th>Realisasi</th><th>Pengeluaran</th><th>Aksi</th></tr></thead>
            <tbody>{data.rows.map((row) => <tr key={row.id}>
              <td>{row.sequence}</td><td>{row.pic_name || "-"}</td><td>{row.department_name || "-"}</td><td>{row.number}<small className="d-block text-secondary">{row.asal_kop}</small></td><td>{row.description}</td><td>{formatDate(row.transaction_date)}</td><td>{formatMoney(row.amount)}</td><td>{row.realized_at ? formatDate(row.realized_at) : "-"}</td><td>{row.reference_no || "-"}</td><td>{formatMoney(row.realized_amount)}</td><td>{row.realized_at ? "-" : formatMoney(row.amount)}</td>
              <td><div className="kasbon-actions">
                {canEdit && <button className="btn btn-sm btn-outline-success" type="button" onClick={() => openAction(row, row.realized_at ? "realization" : "release")}>{row.realized_at ? "Edit realisasi" : "Rilis"}</button>}
                {canEdit && <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => openAction(row, "amount")}>Edit jumlah</button>}
                <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => setDetail(row.transaction_id)}>Detail</button>
              </div></td>
            </tr>)}</tbody>
          </table></div>
        )}
        <nav className="kasbon-pagination" aria-label="Halaman kasbon"><button type="button" className="btn btn-sm btn-outline-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Sebelumnya</button><span>Halaman {page}</span><button type="button" className="btn btn-sm btn-outline-secondary" disabled={page * 30 >= data.total} onClick={() => setPage(page + 1)}>Berikutnya</button></nav>
      </div>
      {action && <div className="kasbon-dialog-backdrop"><form ref={dialogRef} className="kasbon-dialog" role="dialog" aria-modal="true" aria-labelledby="kasbon-dialog-title" onSubmit={save}>
        <h2 id="kasbon-dialog-title">{action.type === "release" ? "Rilis kasbon" : action.type === "amount" ? "Edit jumlah kasbon" : "Edit realisasi"}</h2>
        <p>{action.row.number} · {action.row.description}</p>
        <label> {action.type === "amount" ? "Jumlah kasbon" : "Nominal realisasi"}<input className="form-control" type="text" inputMode="decimal" required value={formatMoneyInput(amount)} onChange={(event) => setAmount(parseMoneyInput(event.target.value))} /></label>
        {action.type !== "amount" && <><label>Tanggal realisasi<input className="form-control" type="date" required min={action.row.transaction_date} value={date} onChange={(event) => setDate(event.target.value)} /></label><label>Nomor voucher<input className="form-control" required maxLength={120} value={reference} onChange={(event) => setReference(event.target.value)} /></label></>}
        <label>Alasan<input className="form-control" required minLength={5} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <div className="kasbon-actions"><button className="btn btn-sm btn-outline-secondary" type="button" disabled={busy} onClick={() => setAction(null)}>Batal</button><button className="btn btn-sm btn-success" disabled={busy} type="submit">{busy ? "Menyimpan..." : "Simpan"}</button></div>
      </form></div>}
      {detail && <ExplorerDetailModal transactionId={detail} onClose={() => { setDetail(null); setRevision((value) => value + 1); }} />}
    </main>
  );
}
