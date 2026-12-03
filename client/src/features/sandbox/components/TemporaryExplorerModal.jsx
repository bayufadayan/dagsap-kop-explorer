import "./TemporaryExplorerModal.css";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FlaskConical,
  LoaderCircle,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  adaptWorkbook,
  chooseSheet,
  columnLabel,
  detectHeader,
  getMapping,
  IMPORT_FIELDS,
  inspectRows,
  textValue,
} from "../../imports/helper/excelInspector.js";
import { inferReportPeriod } from "../helper/temporaryExplorer.js";

export default function TemporaryExplorerModal({ onClose, onView }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialogRef.current.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);
  const [file, setFile] = useState(null);
  const [workbook, setWorkbook] = useState(null);
  const [sheetName, setSheetName] = useState("");
  const [headerRow, setHeaderRow] = useState(4);
  const [mapping, setMapping] = useState({});
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const periodManuallySelected = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const sheet = useMemo(() => workbook?.getWorksheet(sheetName), [workbook, sheetName]);
  const preview = useMemo(
    () => (sheet ? inspectRows(sheet, headerRow, mapping, year, month) : null),
    [sheet, headerRow, mapping, year, month],
  );
  const header = sheet?.getRow(headerRow);
  const columns = Array.from(
    { length: Math.min(Math.max(header?.cellCount || 11, 11), 60) },
    (_, index) => {
      const letter = columnLabel(index + 1);
      const name = textValue(header?.getCell(index + 1).value);
      return { value: letter, label: `${letter}${name ? `: ${name}` : ""}` };
    },
  );
  const months = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];
  const canView = !loading && Boolean(file && preview?.rows?.length && year && month);

  function changeSheet(nextSheetName) {
    const nextSheet = workbook.getWorksheet(nextSheetName);
    const detected = detectHeader(nextSheet);
    const period = inferReportPeriod(nextSheet, detected.headerRow, detected.mapping);
    setSheetName(nextSheetName);
    setHeaderRow(detected.headerRow);
    setMapping(detected.mapping);
    if (!periodManuallySelected.current) {
      setYear(period?.year || "");
      setMonth(period?.month || "");
    }
    setError("");
  }

  async function openFile(event) {
    const next = event.target.files?.[0];
    setFile(null);
    setWorkbook(null);
    setError("");
    periodManuallySelected.current = false;
    setYear("");
    setMonth("");
    if (!next) return;
    if (!/\.xlsx?$/i.test(next.name)) {
      setError("Gunakan file .xlsx atau .xls.");
      return;
    }
    if (next.size > 15 * 1024 * 1024) {
      setError("File maksimal 8 MB.");
      return;
    }
    setLoading(true);
    try {
      const imported = await import("xlsx");
      const XLSX = imported.default || imported;
      const parsedBook = XLSX.read(await next.arrayBuffer(), {
        type: "array",
        cellDates: true,
      });
      const book = adaptWorkbook(parsedBook, XLSX);
      if (!book.worksheets.length) throw new Error("File Excel tidak memiliki sheet.");
      const detected = chooseSheet(book);
      const worksheet = book.getWorksheet(detected.sheetName);
      const period = inferReportPeriod(worksheet, detected.headerRow, detected.mapping);
      setFile(next);
      setWorkbook(book);
      setSheetName(detected.sheetName);
      setHeaderRow(detected.headerRow);
      setMapping(detected.mapping);
      setYear(period?.year || "");
      setMonth(period?.month || "");
      if (detected.score < 6)
        setError("Header belum terdeteksi dengan baik. Periksa mapping sebelum melihat data.");
    } catch (err) {
      setError(err.message || "File Excel gagal dibaca.");
    } finally {
      setLoading(false);
      event.target.value = "";
    }
  }

  function viewData() {
    if (!canView) return;
    // Pass parsed rows only: the workbook and File stay inside this modal and
    // are released when it unmounts. No backend, storage, or import request.
    onView({
      rows: preview.rows,
      footerSummary: preview.footerSummary,
      warnings: preview.warnings,
      counts: preview.counts,
      partial: sheet.rowCount > 20000,
      fileName: file.name,
      sheetName,
      year,
      month,
    });
  }

  return (
    <dialog
      ref={dialogRef}
      className="kop-sandbox-overlay"
      aria-labelledby="kop-sandbox-title"
      onCancel={onClose}
    >
      <section className="kop-sandbox-dialog">
        <header className="kop-sandbox-header">
          <div>
            <span className="kop-sandbox-eyebrow">
              <FlaskConical size={14} /> Mode sementara
            </span>
            <h2 id="kop-sandbox-title">Import KOP via Excel</h2>
            <p>Atur sheet dan mapping terlebih dahulu, lalu jelajahi data di halaman penuh.</p>
          </div>
          <button
            className="kop-sandbox-close"
            type="button"
            onClick={onClose}
            aria-label="Tutup pemeriksaan Excel"
          >
            <X size={20} />
          </button>
        </header>
        <div className="kop-sandbox-body">
          <div className="kop-sandbox-notice">
            <CheckCircle2 size={18} />
            <span>
              <strong>File hanya dibaca di browser.</strong> Data tidak disimpan ke database. Tutup
              pemeriksaan ini untuk kembali ke data sebelumnya, atau pilih Lihat Data untuk membuka
              file baru.
            </span>
          </div>
          <div className="kop-sandbox-file">
            <label className="form-label" htmlFor="kop-sandbox-file">
              Pilih file Excel (.xlsx atau .xls)
            </label>
            <input
              className="form-control"
              type="file"
              id="kop-sandbox-file"
              accept=".xlsx,.xls"
              onChange={openFile}
            />
            {file && (
              <div className="text-secondary small mt-2">
                <FileSpreadsheet size={15} /> {file.name} ({Math.ceil(file.size / 1024)} KB)
              </div>
            )}
          </div>
          {loading && (
            <p className="small text-secondary">
              <LoaderCircle size={15} /> Membaca Excel di browser...
            </p>
          )}
          {error && (
            <div className="alert alert-warning py-2 small" role="alert">
              {error}
            </div>
          )}
          {sheet && (
            <>
              <div className="kop-sandbox-setup">
                <label>
                  Sheet
                  <select
                    className="form-select form-select-sm"
                    value={sheetName}
                    onChange={(event) => changeSheet(event.target.value)}
                  >
                    {workbook.worksheets.map((item) => (
                      <option key={item.name} value={item.name}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Header baris
                  <input
                    type="number"
                    min="1"
                    max="100"
                    className="form-control form-control-sm"
                    value={headerRow}
                    onChange={(event) => {
                      const next = Math.min(100, Math.max(1, Number(event.target.value) || 1));
                      setHeaderRow(next);
                      const nextMapping = getMapping(sheet, next);
                      setMapping(nextMapping);
                      if (!periodManuallySelected.current) {
                        const period = inferReportPeriod(sheet, next, nextMapping);
                        setYear(period?.year || "");
                        setMonth(period?.month || "");
                      }
                    }}
                  />
                </label>
                <label>
                  Tahun laporan
                  <input
                    type="number"
                    min="2000"
                    max="2100"
                    className="form-control form-control-sm"
                    value={year}
                    onChange={(event) => {
                      periodManuallySelected.current = true;
                      setYear(event.target.value ? Number(event.target.value) : "");
                    }}
                  />
                </label>
                <label>
                  Bulan laporan
                  <select
                    className="form-select form-select-sm"
                    value={month}
                    onChange={(event) => {
                      periodManuallySelected.current = true;
                      setMonth(event.target.value ? Number(event.target.value) : "");
                    }}
                  >
                    <option value="">Pilih bulan</option>
                    {months.map((name, i) => (
                      <option key={name} value={i + 1}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <details className="kop-sandbox-mapping">
                <summary>
                  Mapping kolom Excel{" "}
                  <span className="text-secondary small">(otomatis, bisa dikoreksi)</span>
                </summary>
                <div className="kop-sandbox-grid">
                  {IMPORT_FIELDS.map((field) => (
                    <label key={field.key}>
                      {field.label}
                      {field.required && <span className="text-danger"> *</span>}
                      <select
                        className="form-select form-select-sm"
                        value={mapping[field.key] || ""}
                        onChange={(event) => {
                          const nextMapping = { ...mapping, [field.key]: event.target.value };
                          setMapping(nextMapping);
                          if (!periodManuallySelected.current) {
                            const period = inferReportPeriod(sheet, headerRow, nextMapping);
                            setYear(period?.year || "");
                            setMonth(period?.month || "");
                          }
                        }}
                      >
                        <option value="">Tidak dipetakan</option>
                        {columns.map((column) => (
                          <option key={column.value} value={column.value}>
                            {column.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </details>
              {preview?.warnings?.map((warning, index) => (
                <div className="kop-sandbox-warning" key={index}>
                  <AlertTriangle size={15} />
                  {warning}
                </div>
              ))}
              {preview?.counts && (
                <>
                  <div className="kop-sandbox-preview-summary">
                    <span>
                      <strong>{preview.counts.total}</strong> baris terbaca
                    </span>
                    <span>
                      <strong>{preview.counts.transactions}</strong> transaksi
                    </span>
                    <span>
                      <strong>{preview.counts.opening}</strong> saldo awal
                    </span>
                    <span className={preview.counts.invalid ? "text-danger" : ""}>
                      <strong>{preview.counts.invalid}</strong> bermasalah
                    </span>
                  </div>
                  <p className="kop-sandbox-footnote">
                    Pratinjau 5 baris pertama. Baris bermasalah tetap bisa dilihat dan difilter di
                    halaman berikutnya.
                  </p>
                  <div className="kop-sandbox-preview-table">
                    <table className="table table-sm align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Baris</th>
                          <th>Tanggal</th>
                          <th>PIC</th>
                          <th>Keterangan</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.rows.slice(0, 5).map((row) => (
                          <tr key={row.row_number}>
                            <td>{row.row_number}</td>
                            <td>{row.transaction_date || "-"}</td>
                            <td>{row.pic_name || "-"}</td>
                            <td className="kop-sandbox-preview-description" title={row.description}>
                              {row.description}
                            </td>
                            <td>
                              {row.issues.length ? (
                                <span className="kop-sandbox-invalid">
                                  <AlertTriangle size={14} /> Bermasalah
                                </span>
                              ) : (
                                <span className="kop-sandbox-valid">
                                  <CheckCircle2 size={14} /> Valid
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          )}
        </div>
        <footer className="kop-sandbox-footer">
          <span>Mode sementara · tidak ada simpan/commit</span>
          <div className="d-flex gap-2">
            <button className="btn btn-outline-secondary btn-sm" type="button" onClick={onClose}>
              Batal
            </button>
            <button
              className="btn btn-success btn-sm d-flex align-items-center gap-2"
              type="button"
              onClick={viewData}
              disabled={!canView}
            >
              Lihat Data <ArrowRight size={16} />
            </button>
          </div>
        </footer>
      </section>
    </dialog>
  );
}
