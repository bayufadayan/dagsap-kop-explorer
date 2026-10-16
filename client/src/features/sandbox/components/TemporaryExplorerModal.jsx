import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FlaskConical, LoaderCircle, Search, X } from "lucide-react";
import { IMPORT_FIELDS, chooseSheet, columnLabel, detectHeader, getMapping, inspectRows, textValue } from "../../imports/helper/excelInspector.js";
import { exploreTemporaryRows, formatTemporaryMoney, inferReportPeriod } from "../helper/temporaryExplorer.js";
import "./TemporaryExplorerModal.css";

export default function TemporaryExplorerModal({ onClose }) {
  const [file, setFile] = useState(null);
  const [workbook, setWorkbook] = useState(null);
  const [sheetName, setSheetName] = useState("");
  const [headerRow, setHeaderRow] = useState(4);
  const [mapping, setMapping] = useState({});
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [filters, setFilters] = useState({ q: "", period: "", department: "", pic: "", account: "", validity: "", sort: "row" });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const sheet = useMemo(() => workbook?.getWorksheet(sheetName), [workbook, sheetName]);
  const preview = useMemo(() => sheet ? inspectRows(sheet, headerRow, mapping, year, month) : null, [sheet, headerRow, mapping, year, month]);
  const results = useMemo(() => exploreTemporaryRows(preview?.rows || [], filters, page), [preview, filters, page]);
  const header = sheet?.getRow(headerRow);
  const columns = Array.from({ length: Math.min(Math.max(header?.cellCount || 11, 11), 60) }, (_, index) => {
    const letter = columnLabel(index + 1);
    const name = textValue(header?.getCell(index + 1).value);
    return { value: letter, label: `${letter}${name ? ` — ${name}` : ""}` };
  });

  function changeFilter(name, value) {
    setFilters((previous) => ({ ...previous, [name]: value }));
    setPage(1);
  }

  function changeSheet(nextSheetName) {
    const nextSheet = workbook.getWorksheet(nextSheetName);
    const detected = detectHeader(nextSheet);
    const period = inferReportPeriod(nextSheet, detected.headerRow, detected.mapping);
    setSheetName(nextSheetName);
    setHeaderRow(detected.headerRow);
    setMapping(detected.mapping);
    if (period) { setYear(period.year); setMonth(period.month); }
    setFilters({ q: "", period: "", department: "", pic: "", account: "", validity: "", sort: "row" });
    setPage(1);
  }

  async function openFile(event) {
    const next = event.target.files?.[0];
    setFile(null); setWorkbook(null); setError(""); setPage(1);
    setFilters({ q: "", period: "", department: "", pic: "", account: "", validity: "", sort: "row" });
    if (!next) return;
    if (!/\.xlsx$/i.test(next.name)) { setError("Gunakan file .xlsx. Format .xls belum didukung."); return; }
    if (next.size > 8 * 1024 * 1024) { setError("File maksimal 8 MB."); return; }
    setLoading(true);
    try {
      const imported = await import("exceljs");
      const ExcelJS = imported.default || imported;
      const book = new ExcelJS.Workbook();
      await book.xlsx.load(await next.arrayBuffer());
      if (!book.worksheets.length) throw new Error("File Excel tidak memiliki sheet.");
      const detected = chooseSheet(book);
      const worksheet = book.getWorksheet(detected.sheetName);
      const period = inferReportPeriod(worksheet, detected.headerRow, detected.mapping);
      setFile(next);
      setWorkbook(book);
      setSheetName(detected.sheetName);
      setHeaderRow(detected.headerRow);
      setMapping(detected.mapping);
      if (period) { setYear(period.year); setMonth(period.month); }
      if (detected.score < 6) setError("Header belum terdeteksi dengan baik. Sesuaikan mapping secara manual.");
    } catch (err) {
      setError(err.message || "File Excel gagal dibaca.");
    } finally {
      setLoading(false);
      // Allow selecting the exact same file after a failed read.
      event.target.value = "";
    }
  }

  const choices = (key) => [...new Set((preview?.rows || []).map((row) => row[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "id"));
  const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

  return (
    <div className="kop-sandbox-overlay" role="presentation">
      <section className="kop-sandbox-dialog" role="dialog" aria-modal="true" aria-labelledby="kop-sandbox-title">
        <header className="kop-sandbox-header">
          <div><span className="kop-sandbox-eyebrow"><FlaskConical size={14}/> Mode sementara</span><h2 id="kop-sandbox-title">Temporary Excel Explorer</h2><p>Jelajahi file Excel tanpa melakukan import resmi.</p></div>
          <button className="kop-sandbox-close" type="button" onClick={onClose} aria-label="Tutup dan hapus data sementara"><X size={20}/></button>
        </header>
        <div className="kop-sandbox-body">
          <div className="kop-sandbox-notice"><CheckCircle2 size={18}/><span><strong>Hanya di browser.</strong> File tidak dikirim ke backend oleh fitur ini, tidak dicocokkan dengan master database, dan tidak disimpan ke MySQL, localStorage, atau Saved Views. Tutup panel untuk membuang data sementara dari memori aplikasi.</span></div>
          <div className="kop-sandbox-file"><label className="form-label" htmlFor="kop-sandbox-file">Pilih file Excel (.xlsx)</label><input className="form-control form-control-sm" type="file" id="kop-sandbox-file" accept=".xlsx" onChange={openFile}/>{file && <div className="text-secondary small mt-1">{file.name} ({Math.ceil(file.size / 1024)} KB)</div>}</div>
          {loading && <p className="small text-secondary"><LoaderCircle size={15}/> Membaca Excel di browser...</p>}
          {error && <div className="alert alert-warning py-2 small" role="alert">{error}</div>}
          {sheet && <>
            <div className="kop-sandbox-setup">
              <label>Sheet<select className="form-select form-select-sm" value={sheetName} onChange={(event) => changeSheet(event.target.value)}>{workbook.worksheets.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
              <label>Header baris<input type="number" min="1" max="100" className="form-control form-control-sm" value={headerRow} onChange={(event) => { const next = Math.min(100, Math.max(1, Number(event.target.value) || 1)); setHeaderRow(next); setMapping(getMapping(sheet, next)); setPage(1); }}/></label>
              <label>Tahun laporan<input type="number" min="2000" max="2100" className="form-control form-control-sm" value={year} onChange={(event) => { setYear(Number(event.target.value)); setPage(1); }}/></label>
              <label>Bulan laporan<select className="form-select form-select-sm" value={month} onChange={(event) => { setMonth(Number(event.target.value)); setPage(1); }}>{months.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}</select></label>
            </div>
            <details className="kop-sandbox-mapping"><summary>Mapping kolom Excel <span className="text-secondary small">(otomatis, bisa dikoreksi)</span></summary><div className="kop-sandbox-grid">{IMPORT_FIELDS.map((field) => <label key={field.key}>{field.label}{field.required && <span className="text-danger"> *</span>}<select className="form-select form-select-sm" value={mapping[field.key] || ""} onChange={(event) => { setMapping((previous) => ({ ...previous, [field.key]: event.target.value })); setPage(1); }}><option value="">— Tidak dipetakan —</option>{columns.map((column) => <option key={column.value} value={column.value}>{column.label}</option>)}</select></label>)}</div></details>
            {preview?.warnings?.map((warning, index) => <div className="kop-sandbox-warning" key={index}><AlertTriangle size={15}/>{warning}</div>)}
            {sheet.rowCount > 20000 && <div className="alert alert-warning py-2 small">Data melebihi 20.000 baris. Hasil di bawah bersifat parsial; total bukan keseluruhan file.</div>}
            {preview?.counts && <>
              <div className="kop-sandbox-filters">
                <label className="kop-sandbox-search"><Search size={17}/><input className="form-control form-control-sm" value={filters.q} placeholder="Cari PIC, akun, keterangan, referensi..." aria-label="Cari data sementara" onChange={(event) => changeFilter("q", event.target.value)}/></label>
                <select className="form-select form-select-sm" aria-label="Filter periode" value={filters.period} onChange={(event) => changeFilter("period", event.target.value)}><option value="">Semua periode</option>{choices("period").map((value) => <option key={value} value={value}>{value}</option>)}</select>
                <select className="form-select form-select-sm" aria-label="Filter departemen" value={filters.department} onChange={(event) => changeFilter("department", event.target.value)}><option value="">Semua departemen</option>{choices("department_name").map((value) => <option key={value} value={value}>{value}</option>)}</select>
                <select className="form-select form-select-sm" aria-label="Filter PIC" value={filters.pic} onChange={(event) => changeFilter("pic", event.target.value)}><option value="">Semua PIC</option>{choices("pic_name").map((value) => <option key={value} value={value}>{value}</option>)}</select>
                <select className="form-select form-select-sm" aria-label="Filter akun" value={filters.account} onChange={(event) => changeFilter("account", event.target.value)}><option value="">Semua akun</option>{choices("account_code").map((value) => <option key={value} value={value}>{value}</option>)}</select>
                <select className="form-select form-select-sm" aria-label="Filter validasi" value={filters.validity} onChange={(event) => changeFilter("validity", event.target.value)}><option value="">Semua status</option><option value="valid">Valid</option><option value="invalid">Bermasalah</option></select>
                <select className="form-select form-select-sm" aria-label="Urutan" value={filters.sort} onChange={(event) => changeFilter("sort", event.target.value)}><option value="row">Urutan asli Excel</option><option value="date_asc">Tanggal terlama</option><option value="date_desc">Tanggal terbaru</option></select>
              </div>
              <div className="kop-sandbox-stats">
                <div><span>Baris terfilter</span><strong>{results.total}</strong></div>
                <div><span>Transaksi valid</span><strong>{results.summary.transactions}</strong></div>
                <div><span>Saldo awal</span><strong>{results.summary.opening}</strong></div>
                <div><span>Baris bermasalah</span><strong className={results.summary.invalid ? "text-danger" : ""}>{results.summary.invalid}</strong></div>
                <div><span>Debet transaksi</span><strong>{formatTemporaryMoney(results.summary.debit)}</strong></div>
                <div><span>Kredit transaksi</span><strong>{formatTemporaryMoney(results.summary.credit)}</strong></div>
                <div><span>Mutasi bersih</span><strong>{formatTemporaryMoney(results.summary.net)}</strong></div>
              </div>
              <p className="kop-sandbox-footnote">Ringkasan mengikuti filter. Nominal hanya menjumlahkan transaksi valid; saldo awal dipisahkan. Ini bukan rekonsiliasi resmi dan bukan saldo akhir.</p>
              <div className="kop-sandbox-table"><table className="table table-sm table-hover align-middle mb-0"><thead><tr><th>Baris</th><th>Tanggal</th><th>Periode</th><th>PIC</th><th>Departemen</th><th>No Akun</th><th>Keterangan</th><th>Debet</th><th>Kredit</th><th>Saldo Excel</th><th>Status</th></tr></thead><tbody>{results.rows.map((row) => <tr key={row.row_number}><td>{row.row_number}</td><td>{row.transaction_date || "—"}</td><td>{row.period || "—"}</td><td>{row.pic_name || "—"}</td><td>{row.department_name || "—"}</td><td>{row.account_code || "—"}</td><td title={row.description} className="kop-sandbox-description">{row.description}</td><td>{row.debit === null ? "—" : formatTemporaryMoney(row.debit)}</td><td>{row.credit === null ? "—" : formatTemporaryMoney(row.credit)}</td><td>{row.reported_balance === null ? "—" : formatTemporaryMoney(row.reported_balance)}</td><td>{row.issues.length ? <span className="kop-sandbox-invalid" title={row.issues.join("; ")}><AlertTriangle size={14}/> {row.issues[0]}</span> : <span className="kop-sandbox-valid"><CheckCircle2 size={14}/> Valid</span>}</td></tr>)}{!results.rows.length && <tr><td colSpan={11} className="text-center py-4 text-secondary">Tidak ada baris yang cocok dengan filter.</td></tr>}</tbody></table></div>
              <div className="kop-sandbox-pagination"><span>{results.total} baris · Halaman {results.page}/{results.pages}</span><div><button type="button" className="btn btn-outline-secondary btn-sm" disabled={results.page === 1} onClick={() => setPage(results.page - 1)}>Sebelumnya</button><button type="button" className="btn btn-outline-secondary btn-sm" disabled={results.page === results.pages} onClick={() => setPage(results.page + 1)}>Berikutnya</button></div></div>
            </>}
          </>}
        </div>
        <footer className="kop-sandbox-footer"><span>Tidak ada tombol Simpan/Commit dalam mode sementara.</span><button className="btn btn-outline-secondary btn-sm" type="button" onClick={onClose}>Tutup & buang data</button></footer>
      </section>
    </div>
  );
}
