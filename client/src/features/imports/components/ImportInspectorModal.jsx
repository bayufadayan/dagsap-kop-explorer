import "./ImportInspectorModal.css";

import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, LoaderCircle, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { formatMoney } from "../../explorer/helper/explorerFormat";
import { prepareOfficialImport } from "../api/importsApi";
import {
  adaptWorkbook,
  chooseSheet,
  columnLabel,
  detectHeader,
  getMapping,
  IMPORT_FIELDS,
  inspectRows,
  textValue,
} from "../helper/excelInspector";
import ImportManualRows from "./ImportManualRows";
import OfficialImportDraftResults from "./OfficialImportDraftResults";

export default function ImportInspectorModal({ onClose }) {
  const queryClient = useQueryClient();
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const [file, setFile] = useState(null);
  const [workbook, setWorkbook] = useState(null);
  const [sheetName, setSheetName] = useState("");
  const [headerRow, setHeaderRow] = useState(4);
  const [mapping, setMapping] = useState({});
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [serverDraft, setServerDraft] = useState(null);
  const [serverLoading, setServerLoading] = useState(false);
  const [manualRows, setManualRows] = useState([]);
  const sheet = useMemo(() => workbook?.getWorksheet(sheetName), [workbook, sheetName]);
  const result = useMemo(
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

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    closeButtonRef.current?.focus();

    function handleKey(event) {
      if (event.key === "Escape") {
        onClose();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  async function handleFile(event) {
    setServerDraft(null);
    const next = event.target.files?.[0];
    setError("");
    setFile(null);
    setWorkbook(null);
    setShowAll(false);
    setManualRows([]);
    if (!next) return;
    if (!/\.xlsx?$/i.test(next.name)) {
      setError("Gunakan file .xlsx atau .xls.");
      return;
    }
    if (next.size > 15 * 1024 * 1024) {
      setError("File terlalu besar. Batas inspector lokal adalah 8 MB.");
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
      if (!book.worksheets.length) throw new Error("Workbook tidak memiliki worksheet.");
      const detected = chooseSheet(book);
      setFile(next);
      setWorkbook(book);
      setSheetName(detected.sheetName);
      setHeaderRow(detected.headerRow);
      setMapping(detected.mapping);
      if (detected.score < 6)
        setError("Header tidak cukup jelas. Pilih sheet, baris header, dan mapping secara manual.");
    } catch (err) {
      setError(
        err.message || "Gagal membaca file Excel. Pastikan workbook tidak rusak atau terenkripsi.",
      );
    } finally {
      setLoading(false);
    }
  }

  function selectSheet(name) {
    const worksheet = workbook.getWorksheet(name);
    const detected = detectHeader(worksheet);
    setServerDraft(null);
    setSheetName(name);
    setHeaderRow(detected.headerRow);
    setMapping(detected.mapping);
    setShowAll(false);
  }

  function changeHeader(row) {
    const next = Number(row);
    setServerDraft(null);
    setHeaderRow(next);
    setMapping(sheet ? getMapping(sheet, next) : {});
    setShowAll(false);
  }

  async function handleOfficialPrepare() {
    if (!file || !result?.ready) return;
    setServerLoading(true);
    setError("");
    try {
      const draft = await prepareOfficialImport(file, {
        year,
        month,
        sheetName,
        headerRow,
        mapping,
        manualRows: manualRows.map((row) =>
          Object.fromEntries(Object.entries(row).filter(([field]) => field !== "key")),
        ),
      });
      setServerDraft(draft);
    } catch (err) {
      setError(err.response?.data?.error?.message || err.message || "Validasi backend gagal");
    } finally {
      setServerLoading(false);
    }
  }

  const previews = showAll ? (result?.rows || []).slice(0, 100) : (result?.rows || []).slice(0, 15);

  return (
    <div
      className="kop-import-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="kop-import-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="kop-import-heading"
      >
        <header className="kop-import-header">
          <div>
            <span className="kop-import-eyebrow">Excel inspector</span>
            <h2 id="kop-import-heading">Periksa File Excel</h2>
            <p>Pastikan sheet, header, dan kolom terbaca sebelum data masuk ke proses validasi.</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="kop-import-close"
            onClick={onClose}
            aria-label="Tutup inspector"
          >
            <X size={20} />
          </button>
        </header>
        <div className="kop-import-body">
          <div className="kop-import-choose">
            <label htmlFor="kop-import-file" className="kop-import-file-picker">
              <FileSpreadsheet size={24} aria-hidden="true" />
              <span className="kop-import-file-copy">
                <strong>{file ? file.name : "Pilih file laporan"}</strong>
                <small>
                  {file
                    ? `${(file.size / 1024).toFixed(0)} KB, siap diperiksa kembali`
                    : "Format .xlsx atau .xls dengan ukuran maksimal 8 MB"}
                </small>
              </span>
              <span className="kop-import-browse">{file ? "Ganti file" : "Pilih file"}</span>
            </label>
            <input
              id="kop-import-file"
              className="kop-import-file-input"
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFile}
            />
          </div>
          <div className="kop-import-alert">
            Inspeksi awal berlangsung di browser. File baru dikirim ke backend saat kamu memilih
            Validasi Resmi, dan transaksi aktif belum berubah pada tahap ini.
          </div>
          {loading && (
            <div className="kop-import-loading" role="status">
              <div className="kop-import-loading-copy">
                <LoaderCircle size={18} />
                <div>
                  <strong>Memeriksa struktur file</strong>
                  <span>Membaca sheet, posisi header, dan format kolom.</span>
                </div>
              </div>
              <div className="kop-import-skeleton" aria-hidden="true">
                {Array.from({ length: 35 }, (_, index) => (
                  <span key={index} />
                ))}
              </div>
            </div>
          )}
          {error && (
            <div className="alert alert-warning py-2 small" role="alert">
              {error}
            </div>
          )}
          {workbook && (
            <>
              <div className="kop-import-file-status">
                <CheckCircle2 size={17} />
                <span>
                  <strong>File berhasil dibaca.</strong> Periksa hasil deteksi sebelum melanjutkan.
                </span>
              </div>
              <div className="kop-import-controls">
                <label>
                  Sheet
                  <select
                    className="form-select form-select-sm"
                    value={sheetName}
                    onChange={(event) => selectSheet(event.target.value)}
                  >
                    {workbook.worksheets.map((item) => (
                      <option key={item.name} value={item.name}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Baris header
                  <input
                    className="form-control form-control-sm"
                    type="number"
                    min="1"
                    max="100"
                    value={headerRow}
                    onChange={(event) =>
                      changeHeader(Math.min(100, Math.max(1, Number(event.target.value) || 1)))
                    }
                  />
                </label>
                <label>
                  Tahun laporan
                  <input
                    className="form-control form-control-sm"
                    type="number"
                    min="2000"
                    max="2100"
                    value={year}
                    onChange={(event) => {
                      setServerDraft(null);
                      setYear(Number(event.target.value));
                    }}
                  />
                </label>
                <label>
                  Bulan laporan
                  <select
                    className="form-select form-select-sm"
                    value={month}
                    onChange={(event) => {
                      setServerDraft(null);
                      setMonth(Number(event.target.value));
                    }}
                  >
                    {[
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
                    ].map((name, i) => (
                      <option value={i + 1} key={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="kop-import-map-header">
                <h3>Mapping Kolom</h3>
                <span>Otomatis terisi dari header; Depo/Cabang boleh kosong</span>
              </div>
              <div className="kop-import-mapping">
                {IMPORT_FIELDS.map((field) => (
                  <label key={field.key}>
                    {field.label}
                    {field.required && <span className="text-danger"> *</span>}
                    <select
                      className="form-select form-select-sm"
                      value={mapping[field.key] || ""}
                      onChange={(event) => {
                        setServerDraft(null);
                        setMapping((prev) => ({ ...prev, [field.key]: event.target.value }));
                      }}
                    >
                      <option value="">Tidak dipetakan</option>
                      {columns.map((col) => (
                        <option key={col.value} value={col.value}>
                          {col.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <div className="kop-import-map-header">
                <h3>Preview Hasil</h3>
                <span>Belum dibandingkan dengan master / transaksi database</span>
              </div>
              {result?.counts && (
                <div className="kop-import-stats">
                  <span>{result.counts.total} baris data</span>
                  <span>{result.counts.transactions} transaksi</span>
                  <span>{result.counts.opening} saldo awal</span>
                  <span className={result.counts.invalid ? "text-danger" : "text-success"}>
                    {result.counts.invalid} baris bermasalah
                  </span>
                </div>
              )}
              {result?.warnings?.map((warning, index) => (
                <div className="kop-import-warning" key={index}>
                  <AlertTriangle size={15} />
                  {warning}
                </div>
              ))}
              {previews.length > 0 && (
                <div className="kop-import-table-wrap">
                  <table className="table table-sm table-hover align-middle">
                    <thead>
                      <tr>
                        <th>Baris</th>
                        <th>Tanggal</th>
                        <th>PIC</th>
                        <th>Akun</th>
                        <th>Keterangan</th>
                        <th>Debet</th>
                        <th>Kredit</th>
                        <th>Periode</th>
                        <th>Depo/Cabang</th>
                        <th>Validasi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previews.map((row) => (
                        <tr key={row.row_number}>
                          <td>{row.row_number}</td>
                          <td>{row.transaction_date || "-"}</td>
                          <td>{row.pic_name || "-"}</td>
                          <td>{row.account_code || "-"}</td>
                          <td className="kop-import-description">{row.description}</td>
                          <td>{formatMoney(row.debit)}</td>
                          <td>{formatMoney(row.credit)}</td>
                          <td>{row.period || "-"}</td>
                          <td>{row.depo_cabang || "-"}</td>
                          <td>
                            {row.issues.length ? (
                              <span className="text-danger" title={row.issues.join("; ")}>
                                <AlertTriangle size={15} /> {row.issues[0]}
                              </span>
                            ) : (
                              <span className="text-success">
                                <CheckCircle2 size={15} /> OK
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {(result?.rows?.length || 0) > 15 && (
                <button
                  className="btn btn-link btn-sm ps-0"
                  type="button"
                  onClick={() => setShowAll(!showAll)}
                >
                  {showAll ? "Tampilkan 15 baris" : "Lihat maksimal 100 baris"}
                </button>
              )}
              <ImportManualRows
                rows={manualRows}
                onChange={setManualRows}
                onServerDraftChange={() => setServerDraft(null)}
                disabled={serverLoading}
              />
              {result?.ready && (
                <div className="kop-import-ready">
                  <CheckCircle2 size={18} /> Format lokal terbaca. Gunakan validasi backend untuk
                  pemeriksaan resmi.
                </div>
              )}
              {result?.ready && !serverDraft && (
                <button
                  type="button"
                  className="btn btn-kop kop-import-validate"
                  disabled={serverLoading}
                  onClick={handleOfficialPrepare}
                >
                  {serverLoading ? "Memeriksa di backend..." : "Validasi Resmi di Server"}
                </button>
              )}
              {serverDraft && (
                <OfficialImportDraftResults
                  draft={serverDraft}
                  onCommitted={() => {
                    queryClient.invalidateQueries({ queryKey: ["reports"] });
                    queryClient.invalidateQueries({ queryKey: ["explorer-options"] });
                    queryClient.invalidateQueries({ queryKey: ["explorer-summary"] });
                    queryClient.invalidateQueries({ queryKey: ["transactions"] });
                  }}
                  onReset={() => {
                    setServerDraft(null);
                    setError("");
                  }}
                />
              )}
            </>
          )}
        </div>
        <footer className="kop-import-footer">
          <span>
            Validasi resmi membuat draft di server. Menutup modal tidak membatalkan draft tersebut.
          </span>
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>
            Tutup
          </button>
        </footer>
      </section>
    </div>
  );
}
