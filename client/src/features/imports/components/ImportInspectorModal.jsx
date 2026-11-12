import "./ImportInspectorModal.css";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, LoaderCircle, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { useAuthStore } from "../../../stores/useAuthStore";
import { formatMoney } from "../../explorer/helper/explorerFormat";
import { createMasterData, getMasterData } from "../../masters/api/mastersApi";
import { prepareOfficialImport } from "../api/importsApi";
import {
  adaptWorkbook,
  chooseSheet,
  columnLabel,
  detectHeader,
  getMapping,
  IMPORT_FIELDS,
  inferReportPeriod,
  inspectRows,
  textValue,
} from "../helper/excelInspector";
import ImportManualRows from "./ImportManualRows";
import ImportRowEditor from "./ImportRowEditor";
import OfficialImportDraftResults from "./OfficialImportDraftResults";

const EMPTY_BRANCHES = [];
const KOP_NAMES = [
  "GW",
  "Sentul",
  "RPA",
  "Pabrik YK",
  "Jateng-Bantul",
  "Bandung",
  "Banjarmasin",
  "Jember",
  "Lampung",
  "Madiun",
  "Semarang",
  "Serang",
  "Subang",
  "Surabaya",
];
function normalizeName(value) {
  return String(value || "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("id-ID");
}
function suggestOrigin(filename) {
  const words = ` ${filename.replace(/[^\p{L}\p{N}]+/gu, " ").toLocaleLowerCase("id-ID")} `;
  const matches = KOP_NAMES.filter((name) =>
    words.includes(` ${name.replace(/[^\p{L}\p{N}]+/gu, " ").toLocaleLowerCase("id-ID")} `),
  );
  return matches.length === 1 ? matches[0] : "";
}

export default function ImportInspectorModal({ onClose }) {
  const queryClient = useQueryClient();
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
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
  const [showAll, setShowAll] = useState(false);
  const [serverDraft, setServerDraft] = useState(null);
  const [serverLoading, setServerLoading] = useState(false);
  const [manualRows, setManualRows] = useState([]);
  const [asalKop, setAsalKop] = useState("");
  const [branchOverrides, setBranchOverrides] = useState({});
  const [bulkBranch, setBulkBranch] = useState("");
  const [newBranch, setNewBranch] = useState("");
  const [branchSaving, setBranchSaving] = useState(false);
  const [branchError, setBranchError] = useState("");
  const user = useAuthStore((state) => state.user);
  const [previewPage, setPreviewPage] = useState(1);
  const [rowEdits, setRowEdits] = useState({});
  const [skippedRows, setSkippedRows] = useState([]);
  const [openingRow, setOpeningRow] = useState(null);
  const [problemOnly, setProblemOnly] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const branchesQuery = useQuery({
    queryKey: ["import-depo-cabang"],
    queryFn: async () => {
      const first = await getMasterData("depo-cabang", { limit: 100 });
      const pages = await Promise.all(
        Array.from({ length: Math.max(0, first.pagination.total_pages - 1) }, (_, i) =>
          getMasterData("depo-cabang", { limit: 100, page: i + 2 }),
        ),
      );
      return [first, ...pages].flatMap((page) => page.rows);
    },
  });
  const branches = branchesQuery.data || EMPTY_BRANCHES;
  const branchLookup = useMemo(() => {
    const map = new Map();
    const canonical = new Map();
    for (const branch of branches)
      for (const name of [branch.name, ...(branch.aliases || [])]) {
        const key = normalizeName(name);
        if (name === branch.name) canonical.set(key, branch.name);
        const matches = map.get(key) || new Set();
        matches.add(branch.name);
        map.set(key, matches);
      }
    return { map, canonical };
  }, [branches]);
  const sheet = useMemo(() => workbook?.getWorksheet(sheetName), [workbook, sheetName]);
  const parsedResult = useMemo(
    () =>
      sheet
        ? inspectRows(sheet, headerRow, mapping, year, month, {
            edits: rowEdits,
            skippedRows,
            openingRow,
          })
        : null,
    [sheet, headerRow, mapping, year, month, rowEdits, skippedRows, openingRow],
  );
  const result = useMemo(() => {
    if (!parsedResult) return null;
    let unresolved = 0;
    const rows = parsedResult.rows.map((row) => {
      const overridden = Object.hasOwn(branchOverrides, row.row_number);
      const value = overridden ? branchOverrides[row.row_number] : row.depo_cabang;
      const canonical = branchLookup.canonical.get(normalizeName(value));
      const matches = value ? branchLookup.map.get(normalizeName(value)) : null;
      const valid = !value || Boolean(canonical) || !matches || matches.size === 1;
      if (!valid && !row.skipped) unresolved++;
      return {
        ...row,
        source_depo_cabang: row.depo_cabang,
        depo_cabang: canonical || (valid && matches ? [...matches][0] : value),
        branch_unresolved: !valid,
        branch_new: Boolean(value && !canonical && !matches),
      };
    });
    return {
      ...parsedResult,
      rows,
      unresolved,
      ready:
        parsedResult.ready &&
        !unresolved &&
        !branchesQuery.isPending &&
        !branchesQuery.isError &&
        Boolean(asalKop.trim()),
    };
  }, [
    parsedResult,
    branchOverrides,
    branchLookup,
    branchesQuery.isPending,
    branchesQuery.isError,
    asalKop,
  ]);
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
    setRowEdits({});
    setSkippedRows([]);
    setOpeningRow(null);
    setProblemOnly(false);
    setEditingRow(null);
    setServerDraft(null);
    const next = event.target.files?.[0];
    setError("");
    setFile(null);
    setWorkbook(null);
    setShowAll(false);
    setManualRows([]);
    setAsalKop("");
    setBranchOverrides({});
    setBulkBranch("");
    setNewBranch("");
    setBranchError("");
    setPreviewPage(1);
    periodManuallySelected.current = false;
    setYear("");
    setMonth("");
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
      const period = inferReportPeriod(
        book.getWorksheet(detected.sheetName),
        detected.headerRow,
        detected.mapping,
      );
      setYear(period?.year || "");
      setMonth(period?.month || "");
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
    setRowEdits({});
    setSkippedRows([]);
    setOpeningRow(null);
    setEditingRow(null);
    const worksheet = workbook.getWorksheet(name);
    const detected = detectHeader(worksheet);
    setServerDraft(null);
    setSheetName(name);
    setHeaderRow(detected.headerRow);
    setMapping(detected.mapping);
    if (!periodManuallySelected.current) {
      const period = inferReportPeriod(worksheet, detected.headerRow, detected.mapping);
      setYear(period?.year || "");
      setMonth(period?.month || "");
    }
    setShowAll(false);
    setBranchOverrides({});
    setPreviewPage(1);
  }

  function changeHeader(row) {
    setRowEdits({});
    setSkippedRows([]);
    setOpeningRow(null);
    setEditingRow(null);
    const next = Number(row);
    setServerDraft(null);
    setHeaderRow(next);
    const nextMapping = sheet ? getMapping(sheet, next) : {};
    setMapping(nextMapping);
    if (sheet && !periodManuallySelected.current) {
      const period = inferReportPeriod(sheet, next, nextMapping);
      setYear(period?.year || "");
      setMonth(period?.month || "");
    }
    setShowAll(false);
    setBranchOverrides({});
    setPreviewPage(1);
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
        asalKop: asalKop.trim(),
        rowAdjustments: {
          edits: Object.entries(rowEdits).map(([rowNumber, values]) => ({
            row_number: Number(rowNumber),
            values,
          })),
          skipped_rows: skippedRows,
          opening_row: openingRow,
        },
        depoOverrides: Object.entries(branchOverrides)
          .filter(([rowNumber]) => !skippedRows.includes(Number(rowNumber)))
          .map(([rowNumber, value]) => ({
            row_number: Number(rowNumber),
            depo_cabang: value,
          })),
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

  async function addBranch(event) {
    event.preventDefault();
    if (!newBranch.trim() || branchSaving) return;
    setBranchSaving(true);
    setBranchError("");
    try {
      await createMasterData("depo-cabang", { name: newBranch.trim(), aliases: [] });
      setNewBranch("");
      await branchesQuery.refetch();
      queryClient.invalidateQueries({ queryKey: ["master-data", "depo-cabang"] });
    } catch (err) {
      setBranchError(err.response?.data?.error?.message || "Gagal menambah Depo/Cabang.");
    } finally {
      setBranchSaving(false);
    }
  }

  const previewSize = showAll ? 50 : 15;
  const visibleRows = (result?.rows || []).filter(
    (row) => !problemOnly || (!row.skipped && (row.issues.length || row.branch_unresolved)),
  );
  const previewPages = Math.max(1, Math.ceil(visibleRows.length / previewSize));
  const previews = visibleRows.slice((previewPage - 1) * previewSize, previewPage * previewSize);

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
                  Asal KOP <span className="text-danger">*</span>
                  {Array.isArray(user?.originScope) ? (
                    <select
                      className="form-select form-select-sm"
                      value={asalKop}
                      onChange={(event) => {
                        setAsalKop(event.target.value);
                        setServerDraft(null);
                      }}
                    >
                      <option value="">Pilih Asal KOP</option>
                      {user.originScope.map((origin) => (
                        <option key={origin} value={origin}>
                          {origin}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      className="form-control form-control-sm"
                      value={asalKop}
                      maxLength={150}
                      list="kop-origin-list"
                      onChange={(event) => {
                        setAsalKop(event.target.value);
                        setServerDraft(null);
                      }}
                      placeholder="Pilih atau ketik asal KOP"
                    />
                  )}
                  <datalist id="kop-origin-list">
                    {KOP_NAMES.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                  {suggestOrigin(file.name) &&
                    !asalKop &&
                    (!Array.isArray(user?.originScope) ||
                      user.originScope.includes(suggestOrigin(file.name))) && (
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-0"
                        onClick={() => setAsalKop(suggestOrigin(file.name))}
                      >
                        Gunakan saran: {suggestOrigin(file.name)}
                      </button>
                    )}
                </label>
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
                      setServerDraft(null);
                      periodManuallySelected.current = true;
                      setMonth(event.target.value ? Number(event.target.value) : "");
                    }}
                  >
                    <option value="">Pilih bulan</option>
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
                        const nextMapping = { ...mapping, [field.key]: event.target.value };
                        setMapping(nextMapping);
                        setBranchOverrides({});
                        setPreviewPage(1);
                        if (!periodManuallySelected.current) {
                          const period = inferReportPeriod(sheet, headerRow, nextMapping);
                          setYear(period?.year || "");
                          setMonth(period?.month || "");
                        }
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
              {branchesQuery.isError && (
                <div className="alert alert-danger" role="alert">
                  Master Depo/Cabang gagal dimuat.{" "}
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    onClick={() => branchesQuery.refetch()}
                  >
                    Coba lagi
                  </button>
                </div>
              )}
              {user?.permissions?.includes("masters.manage") && (
                <form className="kop-import-controls" onSubmit={addBranch}>
                  <label>
                    Tambah Depo/Cabang ke master
                    <input
                      className="form-control form-control-sm"
                      maxLength={150}
                      value={newBranch}
                      onChange={(event) => setNewBranch(event.target.value)}
                      placeholder="Nama Depo/Cabang"
                    />
                  </label>
                  <button
                    type="submit"
                    className="btn btn-outline-success btn-sm"
                    disabled={!newBranch.trim() || branchSaving}
                  >
                    {branchSaving ? "Menyimpan..." : "Tambah master"}
                  </button>
                </form>
              )}
              {branchError && (
                <div className="alert alert-danger" role="alert">
                  {branchError}
                </div>
              )}
              <div className="kop-import-controls">
                <label>
                  Isi Depo/Cabang kosong
                  <select
                    className="form-select form-select-sm"
                    value={bulkBranch}
                    onChange={(event) => setBulkBranch(event.target.value)}
                  >
                    <option value="">Pilih Depo/Cabang</option>
                    {branches.map((branch) => (
                      <option key={branch.id} value={branch.name}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="btn btn-outline-success btn-sm"
                  disabled={!bulkBranch}
                  onClick={() => {
                    setBranchOverrides((current) => {
                      const next = { ...current };
                      for (const row of result?.rows || [])
                        if (!row.depo_cabang) next[row.row_number] = bulkBranch;
                      return next;
                    });
                    setManualRows((rows) =>
                      rows.map((row) =>
                        row.depo_cabang ? row : { ...row, depo_cabang: bulkBranch },
                      ),
                    );
                    setServerDraft(null);
                  }}
                >
                  Isi baris yang kosong
                </button>
              </div>
              {result?.unresolved > 0 && (
                <div className="alert alert-warning" role="alert">
                  {result.unresolved} baris memiliki Depo/Cabang yang belum dikenal atau ambigu.
                  Pilih nama master pada baris tersebut.
                </div>
              )}
              {result?.rows.some((row) => !row.skipped && row.branch_new) && (
                <p className="text-secondary small">
                  Nama Depo/Cabang baru dari Excel akan diajukan untuk disetujui saat review impor.
                </p>
              )}
              {[
                ...new Set(
                  (result?.rows || [])
                    .filter((row) => row.branch_unresolved)
                    .map((row) => row.source_depo_cabang),
                ),
              ].map((name) => (
                <label key={name} className="d-block mb-2">
                  Samakan “{name}” untuk semua baris
                  <select
                    className="form-select form-select-sm"
                    value=""
                    onChange={(event) => {
                      const value = event.target.value;
                      if (!value) return;
                      setBranchOverrides((current) => {
                        const next = { ...current };
                        for (const row of result.rows)
                          if (
                            row.branch_unresolved &&
                            normalizeName(row.source_depo_cabang) === normalizeName(name)
                          )
                            next[row.row_number] = value;
                        return next;
                      });
                      setServerDraft(null);
                    }}
                  >
                    <option value="">Pilih nama master</option>
                    {branches.map((branch) => (
                      <option key={branch.id} value={branch.name}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              {!asalKop.trim() && (
                <p className="text-secondary small">
                  Isi Asal KOP untuk melanjutkan validasi server.
                </p>
              )}
              {result?.counts && (
                <div className="kop-import-stats">
                  <span>{result.counts.total} baris data</span>
                  <span>{result.counts.transactions} transaksi</span>
                  <span>{result.counts.opening} saldo awal</span>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    aria-pressed={problemOnly}
                    onClick={() => {
                      setProblemOnly(!problemOnly);
                      setPreviewPage(1);
                    }}
                  >
                    {
                      result.rows.filter(
                        (row) => !row.skipped && (row.issues.length || row.branch_unresolved),
                      ).length
                    }{" "}
                    baris bermasalah {problemOnly ? "(tampilkan semua)" : "(lihat)"}
                  </button>
                  {skippedRows.length > 0 && <span>{skippedRows.length} baris dilewati</span>}
                </div>
              )}
              {result?.warnings?.map((warning, index) => (
                <div className="kop-import-warning" key={index}>
                  <AlertTriangle size={15} />
                  {warning}
                </div>
              ))}
              {editingRow && (
                <ImportRowEditor
                  key={editingRow.row_number}
                  row={editingRow}
                  onCancel={() => setEditingRow(null)}
                  onSave={(values) => {
                    setRowEdits((previous) => ({ ...previous, [editingRow.row_number]: values }));
                    setServerDraft(null);
                    setEditingRow(null);
                  }}
                />
              )}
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
                        <th>Saldo</th>
                        <th>Periode</th>
                        <th>Depo/Cabang</th>
                        <th>Validasi</th>
                        <th>Tindakan</th>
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
                          <td>
                            {row.reported_balance === null
                              ? "-"
                              : formatMoney(row.reported_balance)}
                          </td>
                          <td>{row.period || "-"}</td>
                          <td>
                            <select
                              className="form-select form-select-sm"
                              aria-label={`Depo/Cabang baris ${row.row_number}`}
                              value={row.branch_unresolved ? "__unknown__" : row.depo_cabang || ""}
                              onChange={(event) => {
                                setBranchOverrides((previous) => ({
                                  ...previous,
                                  [row.row_number]: event.target.value,
                                }));
                                setServerDraft(null);
                              }}
                            >
                              <option value="">Belum diisi</option>
                              {row.branch_unresolved && (
                                <option value="__unknown__" disabled>
                                  Belum dikenali: {row.source_depo_cabang}
                                </option>
                              )}
                              {row.branch_new && (
                                <option value={row.depo_cabang}>
                                  {row.depo_cabang} (master baru)
                                </option>
                              )}
                              {branches.map((branch) => (
                                <option key={branch.id} value={branch.name}>
                                  {branch.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            {row.skipped ? (
                              <span>Dilewati</span>
                            ) : row.issues.length ? (
                              <span className="text-danger" title={row.issues.join("; ")}>
                                <AlertTriangle size={15} /> {row.issues[0]}
                              </span>
                            ) : (
                              <span className="text-success">
                                <CheckCircle2 size={15} /> OK
                              </span>
                            )}
                          </td>
                          <td>
                            <div className="d-flex gap-1">
                              <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                onClick={() => setEditingRow(row)}
                              >
                                Perbaiki
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                onClick={() => {
                                  if (
                                    !row.skipped &&
                                    !window.confirm(
                                      `Lewati baris ${row.row_number}? Baris ini tidak akan diimpor.`,
                                    )
                                  )
                                    return;
                                  setSkippedRows((previous) =>
                                    row.skipped
                                      ? previous.filter((n) => n !== row.row_number)
                                      : [...previous, row.row_number],
                                  );
                                  if (!row.skipped && openingRow === row.row_number)
                                    setOpeningRow(null);
                                  setServerDraft(null);
                                }}
                              >
                                {row.skipped ? "Batalkan lewati" : "Lewati"}
                              </button>
                              {!row.skipped && row.record_type !== "opening_balance" && (
                                <button
                                  type="button"
                                  className="btn btn-outline-secondary btn-sm"
                                  onClick={() => {
                                    if (row.reported_balance === null) {
                                      setError(
                                        "Isi saldo yang valid pada baris tersebut terlebih dahulu.",
                                      );
                                      return;
                                    }
                                    if (
                                      window.confirm(
                                        `Jadikan baris ${row.row_number} sebagai saldo awal file ini? Tanggal: ${row.transaction_date}, saldo: ${formatMoney(row.reported_balance)}.`,
                                      )
                                    ) {
                                      setOpeningRow(row.row_number);
                                      setServerDraft(null);
                                      setError("");
                                    }
                                  }}
                                >
                                  Jadikan saldo awal
                                </button>
                              )}
                              {row.record_type === "opening_balance" && !row.skipped && (
                                <span>Saldo awal</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {problemOnly && visibleRows.length === 0 && (
                <p className="small text-secondary">
                  Tidak ada baris bermasalah. Tekan tombol baris bermasalah untuk menampilkan semua.
                </p>
              )}
              {(result?.rows?.length || 0) > 15 && (
                <button
                  className="btn btn-link btn-sm ps-0"
                  type="button"
                  onClick={() => {
                    setShowAll(!showAll);
                    setPreviewPage(1);
                  }}
                >
                  {showAll ? "Tampilkan 15 baris per halaman" : "Tampilkan 50 baris per halaman"}
                </button>
              )}
              {previewPages > 1 && (
                <div className="d-flex align-items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={previewPage <= 1}
                    onClick={() => setPreviewPage(previewPage - 1)}
                  >
                    Sebelumnya
                  </button>
                  <span>
                    Halaman {previewPage} dari {previewPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={previewPage >= previewPages}
                    onClick={() => setPreviewPage(previewPage + 1)}
                  >
                    Berikutnya
                  </button>
                </div>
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
            {serverDraft
              ? "Hasil validasi tersedia di atas."
              : !file
                ? "Pilih file Excel untuk memulai."
                : !result?.ready
                  ? "Lengkapi Asal KOP dan mapping, lalu perbaiki atau lewati baris bermasalah sebelum validasi."
                  : "Validasi membuat draft di server."}
          </span>
          <button
            type="button"
            className="btn btn-kop"
            disabled={!result?.ready || serverLoading || Boolean(serverDraft)}
            onClick={handleOfficialPrepare}
          >
            {serverLoading ? "Memeriksa di backend..." : "Validasi Resmi di Server"}
          </button>
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>
            Tutup
          </button>
        </footer>
      </section>
    </div>
  );
}
