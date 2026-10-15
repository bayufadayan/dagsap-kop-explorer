import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Database, FileSpreadsheet, LoaderCircle } from "lucide-react";
import { formatDate, formatMoney } from "../helper/explorerFormat";
import "./ExplorerTable.css";

export default function ExplorerTable({ rows, pagination, loading, error, onRetry, onSort, sortBy, sortOrder, onPage, onDetail, hasReports }) {
  const sortFields = [{ key: "transaction_date", label: "Tanggal" }, { key: "pic_name", label: "PIC" }, { key: "description", label: "Keterangan" }, { key: "debit", label: "Debet" }, { key: "credit", label: "Kredit" }];
  const totalPages = Math.max(pagination?.total_pages || 0, 1);
  const currentPage = pagination?.page || 1;

  return (
    <section className="explorer-table-panel">
      <div className="explorer-table-heading">
        <div><h2>Daftar Transaksi</h2><p>{loading ? "Memuat data..." : `${(pagination?.total ?? 0).toLocaleString("id-ID")} record ditemukan`}</p></div>
        <span className="explorer-data-status"><span/> Data Database</span>
      </div>
      {error ? <div className="explorer-table-state" role="alert"><p>Gagal memuat transaksi: {error}</p><button className="btn btn-sm btn-outline-secondary" onClick={onRetry}>Coba Lagi</button></div>
      : loading ? <div className="explorer-table-state"><LoaderCircle className="explorer-spin" size={25}/><p>Memuat transaksi...</p></div>
      : !rows.length ? <div className="explorer-table-state"><div className="explorer-table-empty-icon">{hasReports ? <Database size={25}/> : <FileSpreadsheet size={25}/>}</div><h3>{hasReports ? "Tidak ada transaksi yang cocok" : "Belum ada laporan KOP"}</h3><p>{hasReports ? "Coba sesuaikan pencarian atau filter. Data asli tetap aman di database." : "Database masih kosong. Fitur import Excel akan diaktifkan pada tahap berikutnya."}</p></div>
      : <div className="explorer-table-scroll"><table className="explorer-data-table">
        <thead><tr>
          {sortFields.slice(0,1).map((field) => <th key={field.key}><button onClick={() => onSort(field.key)}>{field.label}{sortBy === field.key && (sortOrder === "asc" ? <ArrowUp size={13}/> : <ArrowDown size={13}/>)}</button></th>)}
          <th>Periode</th>
          {sortFields.slice(1,2).map((field) => <th key={field.key}><button onClick={() => onSort(field.key)}>{field.label}{sortBy === field.key && (sortOrder === "asc" ? <ArrowUp size={13}/> : <ArrowDown size={13}/>)}</button></th>)}
          <th>Departemen</th><th>No. Akun</th>
          {sortFields.slice(2,3).map((field) => <th key={field.key}><button onClick={() => onSort(field.key)}>{field.label}{sortBy === field.key && (sortOrder === "asc" ? <ArrowUp size={13}/> : <ArrowDown size={13}/>)}</button></th>)}
          <th>Reference No.</th>
          {sortFields.slice(3).map((field) => <th className="text-end" key={field.key}><button onClick={() => onSort(field.key)}>{field.label}{sortBy === field.key && (sortOrder === "asc" ? <ArrowUp size={13}/> : <ArrowDown size={13}/>)}</button></th>)}
          <th className="text-end">Saldo Excel</th>
        </tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id} className={row.record_type === "opening_balance" ? "explorer-opening-row" : ""} onClick={() => onDetail(row.id)} onKeyDown={(event) => { if (event.key === "Enter") onDetail(row.id); }} tabIndex={0} aria-label={`Lihat detail transaksi ${row.description}`} title="Lihat detail transaksi">
          <td className="text-nowrap explorer-cell-date" style={{ borderLeft: row.origin_import_batch?.color ? `3px solid ${row.origin_import_batch.color}` : undefined }}>{formatDate(row.transaction_date)}</td>
          <td><span className="explorer-period-badge">{row.period}</span></td>
          <td>{row.pic_name || "—"}</td><td>{row.department?.name || "—"}</td><td className="text-nowrap">{row.account?.code || "—"}</td>
          <td className="explorer-description">{row.record_type === "opening_balance" && <span className="explorer-opening-tag">Saldo Awal</span>}{row.description || "—"}</td>
          <td>{row.reference_no || "—"}</td>
          <td className="text-end text-nowrap explorer-debit">{formatMoney(row.debit)}</td>
          <td className="text-end text-nowrap explorer-credit">{formatMoney(row.credit)}</td>
          <td className="text-end text-nowrap">{formatMoney(row.reported_balance)}</td>
        </tr>)}</tbody>
      </table></div>}
      {!error && !loading && rows.length > 0 && <div className="explorer-paging">
        <span>Halaman {currentPage} dari {totalPages}</span>
        <div className="d-flex gap-2"><button className="btn btn-sm explorer-page-btn" disabled={currentPage <= 1} onClick={() => onPage(currentPage - 1)} aria-label="Halaman sebelumnya"><ChevronLeft size={16}/></button><button className="btn btn-sm explorer-page-btn" disabled={currentPage >= totalPages} onClick={() => onPage(currentPage + 1)} aria-label="Halaman berikutnya"><ChevronRight size={16}/></button></div>
      </div>}
    </section>
  );
}
