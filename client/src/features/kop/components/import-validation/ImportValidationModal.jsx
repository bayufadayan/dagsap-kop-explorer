import { useState } from "react";
import PropTypes from "prop-types";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Database,
  FileSpreadsheet,
  SearchCheck,
  Table2,
  Trash2,
  X,
} from "lucide-react";

import useImportValidationFlow, {
  IMPORT_FLOW_STATES,
} from "../../hooks/useImportValidationFlow";
import "./ImportValidationModal.css";

const canonicalColumns = [
  ["tanggal", "Tanggal"],
  ["pic", "PIC"],
  ["departement", "Departemen"],
  ["no_akun", "No. Akun"],
  ["nama_akun", "Nama Akun"],
  ["keterangan", "Keterangan"],
  ["reference_no", "Reference No."],
  ["debet", "Debet"],
  ["kredit", "Kredit"],
  ["saldo", "Saldo"],
  ["periode", "Periode"],
];

const decisionClassifications = [
  "duplicate",
  "revision_candidate",
  "ambiguous_candidate",
];

const classificationLabels = {
  ambiguous_candidate: "Ambigu",
  duplicate: "Duplikat",
  new: "Data Baru",
  revision_candidate: "Kandidat Revisi",
};

const getRowData = (row) => row.normalizedData || row.rawData || {};

const formatValue = (value) => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") {
    return new Intl.NumberFormat("id-ID").format(value);
  }
  return String(value);
};

const runUiAction = (action) => {
  try {
    const result = action();
    if (result?.catch) void result.catch(() => {});
  } catch {
    // Error sinkron akan ditampilkan oleh state error milik flow.
  }
};

function ModalButton({
  children,
  disabled = false,
  icon: Icon = null,
  onClick,
  variant = "primary",
}) {
  return (
    <button
      className={`import-modal__button import-modal__button--${variant}`}
      type="button"
      disabled={disabled}
      onClick={() => runUiAction(onClick)}
    >
      {Icon && <Icon aria-hidden="true" size={17} strokeWidth={1.9} />}
      <span>{children}</span>
    </button>
  );
}

ModalButton.propTypes = {
  children: PropTypes.node.isRequired,
  disabled: PropTypes.bool,
  icon: PropTypes.elementType,
  onClick: PropTypes.func.isRequired,
  variant: PropTypes.oneOf(["primary", "secondary", "danger", "text"]),
};

function ValidationProgress({ currentStep, hasError = false }) {
  const steps = ["Validasi File", "Format Tabel", "Validasi Data"];

  return (
    <ol className="validation-progress" aria-label="Progres validasi impor">
      {steps.map((label, index) => {
        const step = index + 1;
        const isComplete = step < currentStep;
        const isCurrent = step === currentStep;

        return (
          <li
            className={`validation-progress__step${isComplete ? " validation-progress__step--complete" : ""}${isCurrent ? " validation-progress__step--current" : ""}${isCurrent && hasError ? " validation-progress__step--error" : ""}`}
            key={label}
          >
            <span className="validation-progress__marker">
              {isComplete ? (
                <Check aria-hidden="true" size={12} strokeWidth={2.7} />
              ) : isCurrent && hasError ? (
                <AlertCircle aria-hidden="true" size={15} strokeWidth={2.2} />
              ) : isCurrent ? (
                step
              ) : (
                <Circle aria-hidden="true" size={12} strokeWidth={2} />
              )}
            </span>
            <span>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

ValidationProgress.propTypes = {
  currentStep: PropTypes.number.isRequired,
  hasError: PropTypes.bool,
};

function ModalShell({ children, error, isBusy, onClose, onRetry, wide }) {
  return (
    <div className="import-modal" role="presentation">
      <div className="import-modal__backdrop" aria-hidden="true" />
      <section
        className={`import-modal__dialog${wide ? " import-modal__dialog--wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-modal-title"
        aria-busy={isBusy}
      >
        <button
          className="import-modal__close"
          type="button"
          aria-label="Tutup validasi impor"
          disabled={isBusy}
          onClick={onClose}
        >
          <X aria-hidden="true" size={17} strokeWidth={1.8} />
        </button>
        {error && (
          <div className="import-modal__request-error" role="alert">
            <AlertCircle aria-hidden="true" size={17} />
            <span>{error}</span>
            {onRetry && (
              <button type="button" onClick={onRetry}>
                Coba lagi
              </button>
            )}
          </div>
        )}
        {children}
        {isBusy && <div className="import-modal__busy-bar" aria-hidden="true" />}
      </section>
    </div>
  );
}

ModalShell.propTypes = {
  children: PropTypes.node.isRequired,
  error: PropTypes.string,
  isBusy: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onRetry: PropTypes.func,
  wide: PropTypes.bool.isRequired,
};

function FileBadge() {
  return (
    <div className="import-modal__file-badge">
      <CheckCircle2 aria-hidden="true" size={16} strokeWidth={2.1} />
      File berhasil dibaca
    </div>
  );
}

function LoadingContent() {
  return (
    <div className="import-modal__body import-modal__body--loading">
      <FileBadge />
      <div className="import-modal__loading-heading">
        <h2 id="import-modal-title">Pratinjau File Excel</h2>
        <p className="import-modal__loading-status">
          <span className="import-modal__spinner" aria-hidden="true" />
          Mengunggah dan memeriksa struktur file
        </p>
        <p>Server sedang memeriksa sheet, posisi header, dan format kolom.</p>
      </div>
      <div className="import-skeleton" aria-label="Memuat pratinjau tabel">
        {Array.from({ length: 63 }, (_, index) => (
          <span
            className={index < 7 ? "import-skeleton__header" : ""}
            key={index}
          >
            <i style={{ width: `${38 + ((index * 23) % 52)}%` }} />
          </span>
        ))}
      </div>
    </div>
  );
}

function MetadataStrip({ fileName, rows, session }) {
  const metadata = [
    ["Nama file", fileName],
    ["Sheet", session?.selectedSheet || "—"],
    [
      "Posisi header",
      session?.headerRowNumber ? `Baris ${session.headerRowNumber}` : "—",
    ],
    ["Data ditemukan", `${session?.summary?.totalRows || rows.length} record`],
  ];

  return (
    <dl className="import-modal__metadata">
      {metadata.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

MetadataStrip.propTypes = {
  fileName: PropTypes.string.isRequired,
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
  session: PropTypes.object,
};

function PreviewTable({ rows }) {
  const visibleRows = rows.slice(0, 8);

  return (
    <div className="import-preview">
      <div className="import-preview__info">
        <span>
          Menampilkan {visibleRows.length} dari {rows.length} record
        </span>
        <span>Geser horizontal untuk melihat kolom lainnya →</span>
      </div>
      <div className="import-preview__viewport">
        <table>
          <thead>
            <tr>
              {canonicalColumns.map(([, label]) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => {
              const rowData = getRowData(row);
              return (
                <tr key={row.id}>
                  {canonicalColumns.map(([field]) => (
                    <td key={field} title={formatValue(rowData[field])}>
                      {formatValue(rowData[field])}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

PreviewTable.propTypes = {
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
};

function PreviewContent({ fileName, isBusy, onChangeFile, onContinue, rows, session }) {
  return (
    <div className="import-modal__body">
      <ValidationProgress currentStep={3} />
      <FileBadge />
      <header className="import-modal__heading">
        <h2 id="import-modal-title">Pratinjau File Excel</h2>
        <p>
          Struktur tabel berhasil ditemukan. Periksa data sebelum melanjutkan
          ke validasi dan pemeriksaan duplikasi.
        </p>
      </header>
      <MetadataStrip fileName={fileName} rows={rows} session={session} />
      <PreviewTable rows={rows} />
      <footer className="import-modal__footer">
        <ModalButton disabled={isBusy} onClick={onChangeFile} variant="text">
          Ganti File
        </ModalButton>
        <ModalButton
          disabled={isBusy}
          icon={SearchCheck}
          onClick={onContinue}
        >
          Validasi &amp; Cek Duplikasi
        </ModalButton>
      </footer>
    </div>
  );
}

PreviewContent.propTypes = {
  fileName: PropTypes.string.isRequired,
  isBusy: PropTypes.bool.isRequired,
  onChangeFile: PropTypes.func.isRequired,
  onContinue: PropTypes.func.isRequired,
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
  session: PropTypes.object,
};

function TableErrorContent({
  fileName,
  isBusy,
  onCancel,
  onChangeFile,
  onManualSelection,
  session,
}) {
  const sheetCount = session?.structureAnalysis?.sheets?.length || 0;

  return (
    <div className="import-modal__body import-modal__body--error">
      <ValidationProgress currentStep={2} hasError />
      <div className="import-modal__empty-message">
        <span className="import-modal__empty-icon" aria-hidden="true">
          <Table2 size={34} strokeWidth={1.55} />
          <i>×</i>
        </span>
        <h2 id="import-modal-title">Format tabel perlu dikonfirmasi</h2>
        <p>
          Server tidak dapat menentukan seluruh struktur tabel secara otomatis.
        </p>
        <strong>Pilih sheet dan batas tabel secara manual untuk melanjutkan.</strong>
        <small>File sudah tersimpan pada session dan tidak perlu diunggah ulang.</small>
        <dl className="import-modal__metadata import-modal__metadata--compact">
          <div>
            <dt>Nama file</dt>
            <dd>{fileName}</dd>
          </div>
          <div>
            <dt>Sheet ditemukan</dt>
            <dd>{sheetCount} sheet</dd>
          </div>
          <div>
            <dt>Status server</dt>
            <dd>{session?.status || "Memerlukan pilihan"}</dd>
          </div>
        </dl>
      </div>
      <footer className="import-modal__footer import-modal__footer--right">
        <ModalButton disabled={isBusy} onClick={onChangeFile} variant="text">
          Ganti File
        </ModalButton>
        <ModalButton disabled={isBusy} onClick={onCancel} variant="secondary">
          Batalkan
        </ModalButton>
        <ModalButton
          disabled={isBusy}
          icon={Table2}
          onClick={onManualSelection}
        >
          Pilih Struktur Manual
        </ModalButton>
      </footer>
    </div>
  );
}

TableErrorContent.propTypes = {
  fileName: PropTypes.string.isRequired,
  isBusy: PropTypes.bool.isRequired,
  onCancel: PropTypes.func.isRequired,
  onChangeFile: PropTypes.func.isRequired,
  onManualSelection: PropTypes.func.isRequired,
  session: PropTypes.object,
};

function ManualSelectionContent({
  fileName,
  isBusy,
  onCancel,
  onChangeFile,
  onUseStructure,
  session,
}) {
  const sheets = session?.structureAnalysis?.sheets || [];
  const initialSheet = session?.selectedSheet || sheets[0]?.name || "";
  const [selectedSheet, setSelectedSheet] = useState(initialSheet);
  const [headerRow, setHeaderRow] = useState(session?.headerRowNumber || null);
  const [lastRow, setLastRow] = useState(session?.endRowNumber || null);
  const [columnMapping, setColumnMapping] = useState(
    session?.columnMapping || {},
  );
  const status = session?.status;
  const needsSheet = status === "needs_sheet_selection";
  const needsHeader = status === "needs_header_selection";
  const needsMapping = status === "needs_column_mapping";
  const needsBoundary = status === "needs_table_boundary";
  const selectedPreview =
    sheets.find(({ name }) => name === selectedSheet)?.preview || [];
  const headerValues =
    selectedPreview.find(({ rowNumber }) => rowNumber === headerRow)?.values || [];
  const mappingComplete = canonicalColumns.every(
    ([field]) => Number.isInteger(columnMapping[field]),
  );
  const isReady = Boolean(
    selectedSheet &&
      (needsSheet ||
        (headerRow &&
          (!needsMapping || mappingComplete) &&
          (!needsBoundary || (lastRow && lastRow > headerRow)))),
  );

  const instructions = needsSheet
    ? ["Pilih Sheet", "Pilih sheet yang berisi tabel KOP."]
    : needsMapping
      ? ["Pasangkan Kolom", "Tentukan kolom Excel untuk setiap field wajib."]
      : needsBoundary
        ? ["Pilih Baris Akhir", "Klik baris atau masukkan nomor baris terakhir."]
        : ["Pilih Baris Header", "Klik nomor baris yang menjadi header tabel."];

  const selectRow = (rowNumber) => {
    if (needsHeader || (!headerRow && !needsBoundary)) {
      setHeaderRow(rowNumber);
      setLastRow(null);
      setColumnMapping({});
    } else if (needsBoundary && rowNumber > headerRow) {
      setLastRow(rowNumber);
    }
  };

  const submitSelection = () => {
    const selection = { sheetName: selectedSheet };
    if (!needsSheet && headerRow) selection.headerRowNumber = headerRow;
    if (needsMapping) selection.columnMapping = columnMapping;
    if (needsBoundary) selection.endRowNumber = Number(lastRow);
    return onUseStructure(selection);
  };

  return (
    <div className="import-modal__body import-modal__body--manual">
      <ValidationProgress currentStep={2} />
      <header className="import-modal__manual-heading">
        <div>
          <h2 id="import-modal-title">Pilih Struktur Tabel</h2>
          <p>Lengkapi bagian struktur yang belum dapat dikenali oleh server.</p>
        </div>
        <span>
          <FileSpreadsheet aria-hidden="true" size={23} strokeWidth={1.7} />
          <span>
            <small>File aktif</small>
            <strong>{fileName}</strong>
          </span>
        </span>
      </header>
      <div className="manual-workspace">
        <aside className="manual-workspace__steps">
          <p>Langkah yang diperlukan</p>
          <div className="is-active">
            <span>1</span>
            <strong>{instructions[0]}</strong>
            <small>{instructions[1]}</small>
          </div>
          {needsBoundary && (
            <label className="manual-workspace__end-row">
              <span>Nomor baris akhir</span>
              <input
                min={(headerRow || 0) + 1}
                type="number"
                value={lastRow || ""}
                onChange={(event) => setLastRow(Number(event.target.value) || null)}
              />
            </label>
          )}
        </aside>
        <div className="manual-sheet">
          <div className="manual-sheet__tabs">
            {sheets.map(({ name }) => (
              <button
                className={name === selectedSheet ? "is-active" : ""}
                type="button"
                key={name}
                onClick={() => {
                  setSelectedSheet(name);
                  setHeaderRow(null);
                  setLastRow(null);
                  setColumnMapping({});
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="manual-sheet__viewport">
            <table>
              <thead>
                <tr>
                  <th />
                  {Array.from({ length: 15 }, (_, index) => (
                    <th key={index}>{String.fromCharCode(65 + index)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {selectedPreview.map(({ rowNumber, values }) => (
                  <tr
                    className={`${rowNumber === headerRow ? "is-header" : ""}${headerRow && lastRow && rowNumber > headerRow && rowNumber <= lastRow ? " is-range" : ""}${rowNumber === lastRow ? " is-last" : ""}`}
                    key={rowNumber}
                  >
                    <th>
                      <button type="button" onClick={() => selectRow(rowNumber)}>
                        {rowNumber}
                      </button>
                    </th>
                    {Array.from({ length: 15 }, (_, index) => (
                      <td key={index} title={formatValue(values[index])}>
                        {formatValue(values[index])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {needsMapping && (
            <div className="manual-mapping">
              <p>Pasangkan semua field wajib dengan kolom pada baris header.</p>
              <div>
                {canonicalColumns.map(([field, label]) => (
                  <label key={field}>
                    <span>{label}</span>
                    <select
                      aria-label={`Kolom untuk ${label}`}
                      value={columnMapping[field] ?? ""}
                      onChange={(event) =>
                        setColumnMapping((current) => ({
                          ...current,
                          [field]: Number(event.target.value),
                        }))
                      }
                    >
                      <option value="">Pilih kolom</option>
                      {headerValues.map((value, index) => {
                        const usedByAnotherField = Object.entries(columnMapping)
                          .some(
                            ([mappedField, mappedIndex]) =>
                              mappedField !== field && mappedIndex === index,
                          );

                        return (
                          <option disabled={usedByAnotherField} key={index} value={index}>
                            {String.fromCharCode(65 + index)} — {formatValue(value)}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <dl className="manual-summary">
        <div><dt>Sheet</dt><dd>{selectedSheet || "Belum dipilih"}</dd></div>
        <div><dt>Header</dt><dd>{headerRow ? `Baris ${headerRow}` : "Belum dipilih"}</dd></div>
        <div><dt>Mapping</dt><dd>{needsMapping ? `${Object.keys(columnMapping).length}/${canonicalColumns.length} kolom` : "Otomatis"}</dd></div>
        <div><dt>Baris akhir</dt><dd>{needsBoundary ? (lastRow ? `Baris ${lastRow}` : "Belum dipilih") : "Dideteksi otomatis"}</dd></div>
        <div><dt>Status</dt><dd>{isReady ? "Siap digunakan" : "Belum lengkap"}</dd></div>
      </dl>
      <footer className="import-modal__footer import-modal__footer--right">
        {!isReady && (
          <span className="import-modal__footer-hint">
            Lengkapi pilihan yang ditandai terlebih dahulu.
          </span>
        )}
        <ModalButton disabled={isBusy} onClick={onChangeFile} variant="text">
          Ganti File
        </ModalButton>
        <ModalButton disabled={isBusy} onClick={onCancel} variant="secondary">
          Keluar
        </ModalButton>
        <ModalButton
          disabled={!isReady || isBusy}
          icon={Table2}
          onClick={submitSelection}
        >
          Gunakan Struktur Ini
        </ModalButton>
      </footer>
    </div>
  );
}

ManualSelectionContent.propTypes = {
  fileName: PropTypes.string.isRequired,
  isBusy: PropTypes.bool.isRequired,
  onCancel: PropTypes.func.isRequired,
  onChangeFile: PropTypes.func.isRequired,
  onUseStructure: PropTypes.func.isRequired,
  session: PropTypes.object,
};

function InvalidRow({ isBusy, onRemove, onSave, row }) {
  const rowData = row.rawData || {};
  const errors = row.validationErrors || [];
  const errorFields = new Set(errors.map(({ field }) => field));
  const [draft, setDraft] = useState(rowData);

  const saveChanges = () => {
    const changes = Object.fromEntries(
      errors.map(({ field }) => [field, draft[field] ?? null]),
    );
    runUiAction(() => onSave(row.id, changes));
  };

  return (
    <tr>
      <td>{row.excelRowNumber}</td>
      {canonicalColumns.map(([field]) => (
        <td key={field}>
          {errorFields.has(field) ? (
            <input
              className="validation-table__invalid-input"
              aria-label={`Perbaiki ${field} baris ${row.excelRowNumber}`}
              value={draft[field] ?? ""}
              onChange={(event) =>
                setDraft((currentDraft) => ({
                  ...currentDraft,
                  [field]: event.target.value,
                }))
              }
            />
          ) : (
            formatValue(rowData[field])
          )}
        </td>
      ))}
      <td className="validation-table__problem">
        <AlertCircle size={15} />
        {errors.map(({ message }) => message).join("; ")}
      </td>
      <td className="validation-table__actions">
        <button type="button" disabled={isBusy} onClick={saveChanges}>
          Simpan
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => runUiAction(() => onRemove(row.id))}
        >
          <Trash2 aria-hidden="true" size={14} />
        </button>
      </td>
    </tr>
  );
}

InvalidRow.propTypes = {
  isBusy: PropTypes.bool.isRequired,
  onRemove: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
  row: PropTypes.object.isRequired,
};

function InvalidDataContent({
  isBusy,
  onCancel,
  onChangeFile,
  onRemove,
  onRemoveAll,
  onSave,
  rows,
}) {
  return (
    <div className="import-modal__body import-modal__body--validation">
      <ValidationProgress currentStep={3} hasError={rows.length > 0} />
      <header className="import-modal__heading import-modal__heading--row">
        <div>
          <h2 id="import-modal-title">Beberapa data perlu diperbaiki</h2>
          <p>Kami menemukan record dengan nilai kosong atau tidak sesuai format.</p>
          <strong>Perbaiki sel merah lalu simpan, atau hapus record dari proses.</strong>
        </div>
        <div className="validation-counts">
          <span className="is-error">
            <AlertCircle size={15} /> Record bermasalah: {rows.length}
          </span>
        </div>
      </header>
      <div className="validation-toolbar">
        <div>
          <button className="is-active is-error" type="button">
            Bermasalah ({rows.length})
          </button>
        </div>
        <ModalButton
          disabled={isBusy || rows.length === 0}
          icon={Trash2}
          onClick={onRemoveAll}
          variant="danger"
        >
          Hapus Semua Record Bermasalah
        </ModalButton>
      </div>
      <div className="validation-table">
        <table>
          <thead>
            <tr>
              <th>No.</th>
              {canonicalColumns.map(([, label]) => <th key={label}>{label}</th>)}
              <th>Masalah</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <InvalidRow
                isBusy={isBusy}
                key={row.id}
                onRemove={onRemove}
                onSave={onSave}
                row={row}
              />
            ))}
          </tbody>
        </table>
      </div>
      <div className="validation-notice">
        <AlertCircle size={16} />
        <strong>{rows.length} record harus diselesaikan sebelum proses dilanjutkan.</strong>
        <span>Perubahan hanya berlaku pada session import ini.</span>
      </div>
      <footer className="import-modal__footer import-modal__footer--right">
        <ModalButton disabled={isBusy} onClick={onChangeFile} variant="text">
          Ganti File
        </ModalButton>
        <ModalButton disabled={isBusy} onClick={onCancel} variant="secondary">
          Keluar
        </ModalButton>
        <span className="import-modal__footer-hint">
          Data akan divalidasi ulang otomatis setelah disimpan.
        </span>
      </footer>
    </div>
  );
}

InvalidDataContent.propTypes = {
  isBusy: PropTypes.bool.isRequired,
  onCancel: PropTypes.func.isRequired,
  onChangeFile: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
  onRemoveAll: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
};

const getResolution = (row) => {
  if (row.classification === "duplicate") return { action: "ignore" };
  if (row.classification === "revision_candidate") {
    return { action: "apply_revision" };
  }
  return {
    action: "make_revision",
    targetId: row.matchedRecordIds?.[0],
  };
};

const resolutionOptions = {
  ambiguous_candidate: [
    ["make_revision", "Jadikan revisi"],
    ["create_new", "Buat data baru"],
    ["skip", "Lewati"],
  ],
  duplicate: [
    ["ignore", "Abaikan duplikat"],
    ["replace", "Ganti data lama"],
    ["create_new", "Tetap buat baru"],
    ["skip", "Lewati"],
  ],
  revision_candidate: [
    ["apply_revision", "Terapkan revisi"],
    ["create_new", "Buat data baru"],
  ],
};

function ResolutionControl({ isBusy, onResolve, row }) {
  const initialResolution = getResolution(row);
  const [action, setAction] = useState(initialResolution.action);
  const [targetId, setTargetId] = useState(initialResolution.targetId || "");
  const matchedIds = row.matchedRecordIds || [];
  const requiresTarget =
    action === "make_revision" || (action === "replace" && matchedIds.length > 1);

  const submitResolution = () => {
    const resolution = { action };
    if (requiresTarget) resolution.targetId = targetId;
    return onResolve(row.id, resolution);
  };

  return (
    <div className="classification-resolution">
      <select
        aria-label={`Tindakan untuk baris ${row.excelRowNumber}`}
        disabled={isBusy}
        value={action}
        onChange={(event) => setAction(event.target.value)}
      >
        {resolutionOptions[row.classification].map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      {requiresTarget && (
        <select
          aria-label={`Target record untuk baris ${row.excelRowNumber}`}
          disabled={isBusy}
          value={targetId}
          onChange={(event) => setTargetId(event.target.value)}
        >
          <option value="">Pilih target</option>
          {matchedIds.map((id, index) => (
            <option key={id} value={id}>Kandidat {index + 1}</option>
          ))}
        </select>
      )}
      <button
        disabled={isBusy || (requiresTarget && !targetId)}
        type="button"
        onClick={() => runUiAction(submitResolution)}
      >
        Konfirmasi
      </button>
    </div>
  );
}

ResolutionControl.propTypes = {
  isBusy: PropTypes.bool.isRequired,
  onResolve: PropTypes.func.isRequired,
  row: PropTypes.object.isRequired,
};

function ClassificationContent({
  isBusy,
  onCancel,
  onChangeFile,
  onFinal,
  onResolve,
  rows,
  summary,
}) {
  const [activeFilter, setActiveFilter] = useState("review");
  const pendingRows = rows.filter(
    (row) =>
      decisionClassifications.includes(row.classification) &&
      !row.resolutionAction,
  );
  const visibleRows = activeFilter === "review" ? pendingRows : rows;
  const decisionTotal = rows.filter((row) =>
    decisionClassifications.includes(row.classification),
  ).length;
  const resolvedTotal = decisionTotal - pendingRows.length;

  return (
    <div className="import-modal__body import-modal__body--classification">
      <ValidationProgress currentStep={3} />
      <header className="import-modal__heading import-modal__heading--row">
        <div>
          <h2 id="import-modal-title">Hasil Pemeriksaan Data</h2>
          <p>Data telah dibandingkan dengan record tersimpan. Tentukan tindakan untuk setiap hasil yang memerlukan keputusan.</p>
        </div>
        <div className="classification-status"><CheckCircle2 size={15} /> Validasi data selesai</div>
      </header>
      <div className="classification-stats">
        <div><span>Total Record</span><strong>{summary?.totalRows || rows.length}</strong><small>Semua data</small></div>
        <div className="is-new"><span>Data Baru</span><strong>{summary?.newRows || 0}</strong><small>Siap diimpor</small></div>
        <div><span>Data Duplikat</span><strong>{summary?.duplicateRows || 0}</strong><small>Perlu keputusan</small></div>
        <div className="is-revision"><span>Kandidat Revisi</span><strong>{summary?.revisionCandidateRows || 0}</strong><small>Perlu diperiksa</small></div>
        <div className="is-ambiguous"><span>Data Ambigu</span><strong>{summary?.ambiguousCandidateRows || 0}</strong><small>Perlu dipilih</small></div>
      </div>
      <div className="classification-toolbar">
        <div>
          <button className={activeFilter === "all" ? "is-active" : ""} type="button" onClick={() => setActiveFilter("all")}>Semua ({rows.length})</button>
          <button className={activeFilter === "review" ? "is-active" : ""} type="button" onClick={() => setActiveFilter("review")}>Perlu Ditinjau ({pendingRows.length})</button>
        </div>
        {pendingRows.length > 0 && <span>{pendingRows.length} keputusan pengguna tersisa</span>}
      </div>
      <div className="classification-table">
        <table>
          <thead><tr><th>No.</th><th>Tanggal</th><th>PIC</th><th>Departemen</th><th>No. Akun</th><th>Nama Akun</th><th>Hasil Pemeriksaan</th><th>Keterangan</th><th>Aksi</th></tr></thead>
          <tbody>
            {visibleRows.map((row) => {
              const rowData = getRowData(row);
              return (
                <tr key={row.id}>
                  <td>{row.excelRowNumber}</td><td>{formatValue(rowData.tanggal)}</td><td>{formatValue(rowData.pic)}</td><td>{formatValue(rowData.departement)}</td><td>{formatValue(rowData.no_akun)}</td><td>{formatValue(rowData.nama_akun)}</td>
                  <td><span className={`classification-badge classification-badge--${row.classification}`}>{classificationLabels[row.classification]}</span></td>
                  <td>{row.resolutionAction ? `Keputusan: ${row.resolutionAction}` : `${row.matchedRecordIds?.length || 0} record cocok ditemukan`}</td>
                  <td>
                    {row.resolutionAction ? (
                      <span className="classification-decided"><Check size={13} /> Selesai</span>
                    ) : decisionClassifications.includes(row.classification) ? (
                      <ResolutionControl
                        isBusy={isBusy}
                        onResolve={onResolve}
                        row={row}
                      />
                    ) : (
                      <span className="classification-decided"><Check size={13} /> Otomatis</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="classification-progress">
        <strong>{resolvedTotal} dari {decisionTotal} keputusan telah diselesaikan</strong>
        <span><i style={{ width: `${decisionTotal ? (resolvedTotal / decisionTotal) * 100 : 100}%` }} /></span>
      </div>
      <footer className="import-modal__footer">
        <ModalButton disabled={isBusy} onClick={onChangeFile} variant="text">Ganti File</ModalButton>
        <ModalButton disabled={isBusy} onClick={onCancel} variant="secondary">Keluar</ModalButton>
        <ModalButton disabled={pendingRows.length > 0 || isBusy} icon={ArrowRight} onClick={onFinal}>Lanjut ke Final Preview</ModalButton>
      </footer>
    </div>
  );
}

ClassificationContent.propTypes = {
  isBusy: PropTypes.bool.isRequired,
  onCancel: PropTypes.func.isRequired,
  onChangeFile: PropTypes.func.isRequired,
  onFinal: PropTypes.func.isRequired,
  onResolve: PropTypes.func.isRequired,
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
  summary: PropTypes.object,
};

function FinalPreviewContent({
  fileName,
  isBusy,
  onBack,
  onChangeFile,
  onImport,
  rows,
  session,
  summary,
}) {
  const processedRows = rows.filter(
    (row) => !["ignore", "skip"].includes(row.resolutionAction),
  );
  const newRows = processedRows.filter(
    (row) => row.classification === "new" || row.resolutionAction === "create_new",
  ).length;
  const revisionRows = processedRows.length - newRows;
  const skippedRows = rows.length - processedRows.length;

  return (
    <div className="import-modal__body import-modal__body--final">
      <header className="import-modal__heading import-modal__heading--row">
        <div>
          <h2 id="import-modal-title">Pratinjau Akhir Import</h2>
          <p>Seluruh data telah diperiksa. Pastikan hasil akhir sudah sesuai sebelum menyimpan perubahan.</p>
        </div>
        <div className="classification-status"><CheckCircle2 size={15} /> Siap disimpan ke database</div>
      </header>
      <div className="final-file-info"><span>Nama file: <strong>{fileName}</strong></span><span>Sheet: <strong>{session?.selectedSheet}</strong></span><span>Total record: <strong>{summary?.totalRows || rows.length}</strong></span></div>
      <div className="classification-stats classification-stats--final">
        <div className="is-new"><span>Data Baru</span><strong>{newRows}</strong><small>Akan ditambahkan</small></div>
        <div className="is-revision"><span>Revisi</span><strong>{revisionRows}</strong><small>Data lama diperbarui</small></div>
        <div><span>Dilewati</span><strong>{skippedRows}</strong><small>Tidak akan disimpan</small></div>
        <div className="is-processed"><span>Total Diproses</span><strong>{processedRows.length}</strong><small>{newRows} baru + {revisionRows} revisi</small></div>
      </div>
      <div className="classification-table final-table">
        <table>
          <thead><tr><th>No.</th><th>Tanggal</th><th>PIC</th><th>Departemen</th><th>No. Akun</th><th>Nama Akun</th><th>Keterangan</th><th>Debet</th><th>Tindakan Final</th><th>Perubahan</th></tr></thead>
          <tbody>
            {rows.slice(0, 20).map((row) => {
              const rowData = getRowData(row);
              const isSkipped = ["ignore", "skip"].includes(row.resolutionAction);
              const isRevision = ["apply_revision", "make_revision", "replace"].includes(row.resolutionAction);
              return (
                <tr key={row.id}><td>{row.excelRowNumber}</td><td>{formatValue(rowData.tanggal)}</td><td>{formatValue(rowData.pic)}</td><td>{formatValue(rowData.departement)}</td><td>{formatValue(rowData.no_akun)}</td><td>{formatValue(rowData.nama_akun)}</td><td>{formatValue(rowData.keterangan)}</td><td>{formatValue(rowData.debet)}</td><td><span className={`final-action final-action--${isRevision ? "revision" : "new"}`}>{isSkipped ? "Dilewati" : isRevision ? "Terapkan Revisi" : "Tambah Data Baru"}</span></td><td>{isSkipped ? "Tidak diproses" : isRevision ? "Record lama diperbarui" : "Record baru"}</td></tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="final-notice"><div><strong>Perubahan yang akan disimpan</strong><span>{newRows} record baru • {revisionRows} revisi • {skippedRows} dilewati</span></div><p><AlertCircle size={15} /> Proses berikutnya benar-benar menyimpan perubahan ke database.</p></div>
      <footer className="import-modal__footer">
        <div className="import-modal__footer-group">
          <ModalButton disabled={isBusy} onClick={onChangeFile} variant="text">Ganti File</ModalButton>
          <ModalButton disabled={isBusy} onClick={onBack} variant="secondary">Kembali ke Hasil Pemeriksaan</ModalButton>
        </div>
        <div className="import-modal__footer-group"><span>{processedRows.length} record diproses</span><ModalButton disabled={isBusy} icon={Database} onClick={onImport}>Import {processedRows.length} Record</ModalButton></div>
      </footer>
    </div>
  );
}

FinalPreviewContent.propTypes = {
  fileName: PropTypes.string.isRequired,
  isBusy: PropTypes.bool.isRequired,
  onBack: PropTypes.func.isRequired,
  onChangeFile: PropTypes.func.isRequired,
  onImport: PropTypes.func.isRequired,
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
  session: PropTypes.object,
  summary: PropTypes.object,
};

function ImportValidationModal({ file, onChooseFile, onClose, onComplete }) {
  const flow = useImportValidationFlow(file);
  const [isChangingFile, setIsChangingFile] = useState(false);
  const isBusy = flow.isBusy || isChangingFile;
  const isWide = flow.state === IMPORT_FLOW_STATES.MANUAL_SELECTION;

  const handleClose = () => {
    void flow.cancel();
    onClose();
  };

  const handleChooseFile = async () => {
    if (isBusy) return;

    setIsChangingFile(true);

    try {
      await flow.cancel();
      await onChooseFile();
    } catch {
      setIsChangingFile(false);
    }
  };

  const handleCommit = async () => {
    try {
      await flow.commit();
      await onComplete();
    } catch {
      // Pesan kegagalan ditampilkan oleh hook.
    }
  };

  let content;
  switch (flow.state) {
    case IMPORT_FLOW_STATES.LOADING:
      content = <LoadingContent />;
      break;
    case IMPORT_FLOW_STATES.TABLE_ERROR:
      content = <TableErrorContent fileName={file.name} isBusy={isBusy} onCancel={handleClose} onChangeFile={handleChooseFile} onManualSelection={flow.goToManualSelection} session={flow.session} />;
      break;
    case IMPORT_FLOW_STATES.MANUAL_SELECTION:
      content = <ManualSelectionContent fileName={file.name} isBusy={isBusy} onCancel={handleClose} onChangeFile={handleChooseFile} onUseStructure={flow.updateStructure} session={flow.session} />;
      break;
    case IMPORT_FLOW_STATES.INVALID_DATA:
      content = <InvalidDataContent isBusy={isBusy} onCancel={handleClose} onChangeFile={handleChooseFile} onRemove={flow.removeRow} onRemoveAll={flow.removeAllInvalidRows} onSave={flow.updateRow} rows={flow.unresolvedProblems} />;
      break;
    case IMPORT_FLOW_STATES.CLASSIFICATION:
      content = <ClassificationContent isBusy={isBusy} onCancel={handleClose} onChangeFile={handleChooseFile} onFinal={flow.goToFinalPreview} onResolve={flow.resolveRow} rows={flow.rows} summary={flow.summary} />;
      break;
    case IMPORT_FLOW_STATES.FINAL_PREVIEW:
      content = <FinalPreviewContent fileName={file.name} isBusy={isBusy} onBack={flow.goBackToClassification} onChangeFile={handleChooseFile} onImport={handleCommit} rows={flow.rows} session={flow.session} summary={flow.summary} />;
      break;
    default:
      content = <PreviewContent fileName={file.name} isBusy={isBusy} onChangeFile={handleChooseFile} onContinue={flow.validateData} rows={flow.rows} session={flow.session} />;
  }

  return (
    <ModalShell
      error={flow.error}
      isBusy={isBusy}
      onClose={handleClose}
      onRetry={flow.session ? null : flow.beginUpload}
      wide={isWide}
    >
      {content}
    </ModalShell>
  );
}

ImportValidationModal.propTypes = {
  file: PropTypes.instanceOf(File).isRequired,
  onChooseFile: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  onComplete: PropTypes.func.isRequired,
};

export default ImportValidationModal;
