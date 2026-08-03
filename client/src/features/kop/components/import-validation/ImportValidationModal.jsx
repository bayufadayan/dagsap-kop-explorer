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
  RefreshCw,
  SearchCheck,
  Table2,
  Trash2,
  X,
} from "lucide-react";

import {
  IMPORT_CLASSIFICATION_ROWS,
  IMPORT_FILE_METADATA,
  IMPORT_FINAL_ROWS,
  IMPORT_PREVIEW_ROWS,
  IMPORT_VALIDATION_PROBLEMS,
} from "../../data/importValidationDummyData";
import useImportValidationFlow, {
  IMPORT_FLOW_STATES,
} from "../../hooks/useImportValidationFlow";
import "./ImportValidationModal.css";

const tableColumns = [
  ["date", "Tanggal"],
  ["pic", "PIC"],
  ["department", "Departemen"],
  ["accountNumber", "No. Akun"],
  ["accountName", "Nama Akun"],
  ["description", "Keterangan"],
  ["referenceNumber", "Reference No."],
  ["debit", "Debet"],
  ["credit", "Kredit"],
  ["balance", "Saldo"],
  ["period", "Periode"],
];

const formatNumber = (value) =>
  typeof value === "number" ? new Intl.NumberFormat("id-ID").format(value) : value;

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
      onClick={onClick}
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
              ) : isCurrent ? (
                hasError ? (
                  <AlertCircle aria-hidden="true" size={15} strokeWidth={2.2} />
                ) : (
                  step
                )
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

function ModalShell({ children, onClose, wide = false }) {
  return (
    <div className="import-modal" role="presentation">
      <div className="import-modal__backdrop" aria-hidden="true" />
      <section
        className={`import-modal__dialog${wide ? " import-modal__dialog--wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-modal-title"
      >
        <button
          className="import-modal__close"
          type="button"
          aria-label="Tutup validasi impor"
          onClick={onClose}
        >
          <X aria-hidden="true" size={17} strokeWidth={1.8} />
        </button>
        {children}
      </section>
    </div>
  );
}

ModalShell.propTypes = {
  children: PropTypes.node.isRequired,
  onClose: PropTypes.func.isRequired,
  wide: PropTypes.bool,
};

function FileBadge() {
  return (
    <div className="import-modal__file-badge">
      <CheckCircle2 aria-hidden="true" size={16} strokeWidth={2.1} />
      File berhasil dibaca
    </div>
  );
}

function MetadataStrip({ fileName }) {
  const metadata = [
    ["Nama file", fileName],
    ["Sheet", IMPORT_FILE_METADATA.sheet],
    ["Posisi header", `Baris ${IMPORT_FILE_METADATA.headerRow}`],
    ["Data ditemukan", `${IMPORT_FILE_METADATA.totalRecords} record`],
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
};

function PreviewTable({ rows = IMPORT_PREVIEW_ROWS }) {
  return (
    <div className="import-preview">
      <div className="import-preview__info">
        <span>Menampilkan {rows.length} dari 128 record</span>
        <span>Geser horizontal untuk melihat kolom lainnya →</span>
      </div>
      <div className="import-preview__viewport">
        <table>
          <thead>
            <tr>
              {tableColumns.map(([, label]) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                {tableColumns.map(([key]) => (
                  <td
                    className={["debit", "credit", "balance"].includes(key) ? "is-numeric" : ""}
                    key={key}
                    title={String(row[key])}
                  >
                    {formatNumber(row[key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

PreviewTable.propTypes = {
  rows: PropTypes.arrayOf(PropTypes.object),
};

function LoadingContent() {
  return (
    <div className="import-modal__body import-modal__body--loading">
      <FileBadge />
      <div className="import-modal__loading-heading">
        <h2 id="import-modal-title">Pratinjau File Excel</h2>
        <p className="import-modal__loading-status">
          <span className="import-modal__spinner" aria-hidden="true" />
          Memeriksa struktur file
        </p>
        <p>Kami sedang memeriksa sheet, posisi header, dan format kolom.</p>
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

function PreviewContent({ fileName, onChangeFile, onContinue }) {
  return (
    <div className="import-modal__body">
      <ValidationProgress currentStep={3} />
      <FileBadge />
      <header className="import-modal__heading">
        <h2 id="import-modal-title">Pratinjau File Excel</h2>
        <p>
          Struktur tabel berhasil ditemukan. Periksa data sebelum melanjutkan
          ke pemeriksaan duplikasi.
        </p>
      </header>
      <MetadataStrip fileName={fileName} />
      <PreviewTable />
      <footer className="import-modal__footer">
        <ModalButton onClick={onChangeFile} variant="text">
          Ganti File
        </ModalButton>
        <ModalButton icon={SearchCheck} onClick={onContinue}>
          Cek Duplikasi Data
        </ModalButton>
      </footer>
    </div>
  );
}

PreviewContent.propTypes = {
  fileName: PropTypes.string.isRequired,
  onChangeFile: PropTypes.func.isRequired,
  onContinue: PropTypes.func.isRequired,
};

function TableErrorContent({ fileName, onCancel, onManualSelection }) {
  return (
    <div className="import-modal__body import-modal__body--error">
      <ValidationProgress currentStep={2} hasError />
      <div className="import-modal__empty-message">
        <span className="import-modal__empty-icon" aria-hidden="true">
          <Table2 size={34} strokeWidth={1.55} />
          <i>×</i>
        </span>
        <h2 id="import-modal-title">Format tabel tidak ditemukan</h2>
        <p>
          Sistem tidak dapat menemukan struktur tabel dan header yang sesuai
          secara otomatis.
        </p>
        <strong>
          Pilih sheet dan baris header secara manual untuk melanjutkan.
        </strong>
        <small>File tetap tersedia dan tidak perlu diunggah ulang.</small>
        <dl className="import-modal__metadata import-modal__metadata--compact">
          <div>
            <dt>Nama file</dt>
            <dd>{fileName}</dd>
          </div>
          <div>
            <dt>Sheet ditemukan</dt>
            <dd>3 sheet</dd>
          </div>
          <div>
            <dt>Baris yang diperiksa</dt>
            <dd>10 baris pertama per sheet</dd>
          </div>
        </dl>
      </div>
      <footer className="import-modal__footer import-modal__footer--right">
        <ModalButton onClick={onCancel} variant="secondary">
          Batalkan
        </ModalButton>
        <ModalButton icon={Table2} onClick={onManualSelection}>
          Pilih Sheet &amp; Header Manual
        </ModalButton>
      </footer>
    </div>
  );
}

TableErrorContent.propTypes = {
  fileName: PropTypes.string.isRequired,
  onCancel: PropTypes.func.isRequired,
  onManualSelection: PropTypes.func.isRequired,
};

function ManualSelectionContent({ fileName, onCancel, onUseStructure }) {
  const [headerRow, setHeaderRow] = useState(null);
  const [lastRow, setLastRow] = useState(null);
  const rows = Array.from({ length: 15 }, (_, index) => index + 1);
  const isReady = headerRow && lastRow;

  const selectRow = (rowNumber) => {
    if (!headerRow || lastRow) {
      setHeaderRow(rowNumber);
      setLastRow(null);
      return;
    }

    if (rowNumber > headerRow) {
      setLastRow(rowNumber);
    }
  };

  return (
    <div className="import-modal__body import-modal__body--manual">
      <ValidationProgress currentStep={2} />
      <header className="import-modal__manual-heading">
        <div>
          <h2 id="import-modal-title">Pilih Struktur Tabel</h2>
          <p>Tentukan sheet, baris header, dan batas akhir data yang akan diproses.</p>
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
          <p>Pilih batas tabel</p>
          <div className={!headerRow ? "is-active" : "is-complete"}>
            <span>1</span>
            <strong>Pilih Baris Header</strong>
            <small>Klik nomor baris yang menjadi header tabel.</small>
          </div>
          <div className={headerRow && !lastRow ? "is-active" : ""}>
            <span>2</span>
            <strong>Pilih Baris Akhir</strong>
            <small>Klik nomor baris terakhir yang masih termasuk data.</small>
          </div>
        </aside>
        <div className="manual-sheet">
          <div className="manual-sheet__tabs">
            {['KOP', 'Master Akun', 'Referensi', 'Sheet 4'].map((sheet, index) => (
              <button className={index === 0 ? "is-active" : ""} type="button" key={sheet}>
                {sheet}
              </button>
            ))}
          </div>
          <div className="manual-sheet__viewport">
            <table>
              <thead>
                <tr>
                  <th />
                  {['A','B','C','D','E','F','G','H','I','J','K'].map((column) => (
                    <th key={column}>{column}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((rowNumber) => {
                  const sourceRow = IMPORT_PREVIEW_ROWS[(rowNumber - 5) % IMPORT_PREVIEW_ROWS.length];
                  const rowValues = rowNumber === 1
                    ? ['Laporan KOP GW Periode II April 2026','','','','','','','','','','']
                    : rowNumber === 4
                      ? tableColumns.map(([, label]) => label)
                      : rowNumber > 4
                        ? tableColumns.map(([key]) => formatNumber(sourceRow[key]))
                        : [`File sumber baris ${rowNumber}`,'','','','','','','','','',''];

                  return (
                    <tr
                      className={`${rowNumber === headerRow ? "is-header" : ""}${headerRow && lastRow && rowNumber > headerRow && rowNumber <= lastRow ? " is-range" : ""}${rowNumber === lastRow ? " is-last" : ""}`}
                      key={rowNumber}
                    >
                      <th>
                        <button type="button" onClick={() => selectRow(rowNumber)}>
                          {rowNumber}
                        </button>
                      </th>
                      {rowValues.map((value, index) => (
                        <td key={`${rowNumber}-${index}`} title={String(value)}>{value}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <dl className="manual-summary">
        <div><dt>Sheet</dt><dd>KOP</dd></div>
        <div><dt>Header</dt><dd>{headerRow ? `Baris ${headerRow}` : 'Belum dipilih'}</dd></div>
        <div><dt>Baris akhir</dt><dd>{lastRow ? `Baris ${lastRow}` : 'Belum dipilih'}</dd></div>
        <div><dt>Rentang data</dt><dd>{isReady ? `${headerRow + 1}–${lastRow}` : '—'}</dd></div>
        <div><dt>Data ditemukan</dt><dd>{isReady ? `${lastRow - headerRow} record` : '—'}</dd></div>
      </dl>
      <footer className="import-modal__footer import-modal__footer--right">
        {!isReady && <span className="import-modal__footer-hint">Pilih baris header dan baris akhir terlebih dahulu.</span>}
        <ModalButton onClick={onCancel} variant="secondary">Keluar</ModalButton>
        <ModalButton disabled={!isReady} icon={Table2} onClick={onUseStructure}>
          Gunakan Struktur Ini
        </ModalButton>
      </footer>
    </div>
  );
}

ManualSelectionContent.propTypes = {
  fileName: PropTypes.string.isRequired,
  onCancel: PropTypes.func.isRequired,
  onUseStructure: PropTypes.func.isRequired,
};

function InvalidDataContent({
  onCancel,
  onResolveAll,
  onResolveProblem,
  onSubmit,
  unresolvedProblems,
}) {
  const [activeTab, setActiveTab] = useState("issues");
  const unresolvedIds = unresolvedProblems.map(({ id }) => id);
  const displayedProblems = activeTab === "issues"
    ? IMPORT_VALIDATION_PROBLEMS.filter(({ id }) => unresolvedIds.includes(id))
    : IMPORT_VALIDATION_PROBLEMS;

  return (
    <div className="import-modal__body import-modal__body--validation">
      <ValidationProgress currentStep={3} hasError={unresolvedProblems.length > 0} />
      <header className="import-modal__heading import-modal__heading--row">
        <div>
          <h2 id="import-modal-title">Beberapa data perlu diperbaiki</h2>
          <p>Kami menemukan record dengan nilai kosong atau tidak sesuai format.</p>
          <strong>Klik sel merah untuk memperbaiki data secara langsung.</strong>
        </div>
        <div className="validation-counts">
          <span><CheckCircle2 size={15} /> Record valid: {128 - unresolvedProblems.length}</span>
          <span className="is-error"><AlertCircle size={15} /> Record bermasalah: {unresolvedProblems.length}</span>
        </div>
      </header>
      <div className="validation-toolbar">
        <div>
          <button className={activeTab === "all" ? "is-active" : ""} type="button" onClick={() => setActiveTab("all")}>Semua Data (128)</button>
          <button className={activeTab === "issues" ? "is-active is-error" : ""} type="button" onClick={() => setActiveTab("issues")}>Bermasalah ({unresolvedProblems.length})</button>
        </div>
        <ModalButton disabled={unresolvedProblems.length === 0} icon={Trash2} onClick={onResolveAll} variant="danger">
          Hapus Semua Record Bermasalah
        </ModalButton>
      </div>
      <div className="validation-table">
        <table>
          <thead><tr><th>No.</th>{tableColumns.map(([, label]) => <th key={label}>{label}</th>)}<th>Masalah</th></tr></thead>
          <tbody>
            {displayedProblems.map((problem, index) => {
              const row = IMPORT_PREVIEW_ROWS[index % IMPORT_PREVIEW_ROWS.length];
              const isResolved = !unresolvedIds.includes(problem.id);
              return (
                <tr className={isResolved ? "is-resolved" : ""} key={problem.id}>
                  <td>{problem.id}</td>
                  {tableColumns.map(([key]) => (
                    <td key={key}>
                      {key === problem.field && !isResolved ? (
                        <button className="validation-table__invalid-cell" type="button" title={problem.suggestion} onClick={() => onResolveProblem(problem.id)}>
                          {problem.invalidValue || "Kosong"}
                        </button>
                      ) : formatNumber(row[key])}
                    </td>
                  ))}
                  <td className={isResolved ? "validation-table__success" : "validation-table__problem"}>
                    {isResolved ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                    {isResolved ? "Sudah diperbaiki" : problem.message}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {displayedProblems.length === 0 && (
          <div className="validation-table__empty"><CheckCircle2 size={24} /> Semua masalah telah diselesaikan.</div>
        )}
      </div>
      <div className={`validation-notice${unresolvedProblems.length === 0 ? " is-success" : ""}`}>
        {unresolvedProblems.length > 0 ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
        <strong>{unresolvedProblems.length > 0 ? `${unresolvedProblems.length} record perlu diperbaiki sebelum proses dapat dilanjutkan.` : "Semua record siap untuk divalidasi ulang."}</strong>
        <span>Perubahan hanya berlaku pada data yang akan diimpor.</span>
      </div>
      <footer className="import-modal__footer import-modal__footer--right">
        <ModalButton onClick={onCancel} variant="secondary">Keluar</ModalButton>
        <ModalButton disabled={unresolvedProblems.length > 0} icon={RefreshCw} onClick={onSubmit}>
          Validasi Ulang
        </ModalButton>
      </footer>
    </div>
  );
}

InvalidDataContent.propTypes = {
  onCancel: PropTypes.func.isRequired,
  onResolveAll: PropTypes.func.isRequired,
  onResolveProblem: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  unresolvedProblems: PropTypes.arrayOf(PropTypes.object).isRequired,
};

function ClassificationContent({ decisions, onBack, onDecide, onFinal }) {
  const [activeFilter, setActiveFilter] = useState("review");
  const pendingRows = IMPORT_CLASSIFICATION_ROWS.filter(({ id }) => !decisions[id]);
  const visibleRows = activeFilter === "review" ? pendingRows : IMPORT_CLASSIFICATION_ROWS;
  const isComplete = pendingRows.length === 0;

  return (
    <div className="import-modal__body import-modal__body--classification">
      <ValidationProgress currentStep={3} />
      <header className="import-modal__heading import-modal__heading--row">
        <div>
          <h2 id="import-modal-title">Hasil Pemeriksaan Data</h2>
          <p>Data telah dibandingkan dengan record yang tersimpan. Periksa kandidat revisi dan data ambigu sebelum melanjutkan.</p>
        </div>
        <div className="classification-status"><CheckCircle2 size={15} /> Validasi data selesai</div>
      </header>
      <div className="classification-stats">
        <div><span>Total Record</span><strong>128</strong><small>Semua data</small></div>
        <div className="is-new"><span>Data Baru</span><strong>100</strong><small>Siap diimpor</small></div>
        <div><span>Data Duplikat</span><strong>18</strong><small>Dilewati</small></div>
        <div className="is-revision"><span>Kandidat Revisi</span><strong>7</strong><small>Perlu diperiksa</small></div>
        <div className="is-ambiguous"><span>Data Ambigu</span><strong>3</strong><small>Perlu dipilih</small></div>
      </div>
      <div className="classification-toolbar">
        <div>
          <button className={activeFilter === "all" ? "is-active" : ""} type="button" onClick={() => setActiveFilter("all")}>Semua (128)</button>
          <button className={activeFilter === "review" ? "is-active" : ""} type="button" onClick={() => setActiveFilter("review")}>Perlu Ditinjau ({pendingRows.length})</button>
        </div>
        {!isComplete && <span>{pendingRows.length} keputusan pengguna tersisa</span>}
      </div>
      <div className="classification-table">
        <table>
          <thead><tr><th>No.</th><th>Tanggal</th><th>PIC</th><th>Departemen</th><th>No. Akun</th><th>Nama Akun</th><th>Hasil Pemeriksaan</th><th>Perubahan</th><th>Aksi</th></tr></thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={row.id}>
                <td>{String(row.id).padStart(2, '0')}</td><td>{row.date}</td><td>{row.pic}</td><td>{row.department}</td><td>{row.accountNumber}</td><td>{row.accountName}</td>
                <td><span className={`classification-badge classification-badge--${row.classification}`}>{row.classificationLabel}</span></td>
                <td>{decisions[row.id] ? `Keputusan: ${decisions[row.id]}` : row.changeSummary}</td>
                <td>
                  {decisions[row.id] ? (
                    <span className="classification-decided"><Check size={13} /> Selesai</span>
                  ) : (
                    <button type="button" onClick={() => onDecide(row.id, row.classification === 'ambiguous' ? 'Pilih record lama' : 'Terapkan revisi')}>
                      {row.classification === 'ambiguous' ? 'Pilih Record' : 'Periksa'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {visibleRows.length === 0 && <div className="validation-table__empty"><CheckCircle2 size={24} /> Semua keputusan telah diselesaikan.</div>}
      </div>
      <div className="classification-progress">
        <strong>{IMPORT_CLASSIFICATION_ROWS.length - pendingRows.length} dari {IMPORT_CLASSIFICATION_ROWS.length} record telah diperiksa</strong>
        <span><i style={{ width: `${((IMPORT_CLASSIFICATION_ROWS.length - pendingRows.length) / IMPORT_CLASSIFICATION_ROWS.length) * 100}%` }} /></span>
      </div>
      <footer className="import-modal__footer">
        <ModalButton onClick={onBack} variant="secondary">Keluar</ModalButton>
        <ModalButton disabled={!isComplete} icon={ArrowRight} onClick={onFinal}>Lanjut ke Final Preview</ModalButton>
      </footer>
    </div>
  );
}

ClassificationContent.propTypes = {
  decisions: PropTypes.objectOf(PropTypes.string).isRequired,
  onBack: PropTypes.func.isRequired,
  onDecide: PropTypes.func.isRequired,
  onFinal: PropTypes.func.isRequired,
};

function FinalPreviewContent({ onBack, onImport }) {
  return (
    <div className="import-modal__body import-modal__body--final">
      <header className="import-modal__heading import-modal__heading--row">
        <div>
          <h2 id="import-modal-title">Pratinjau Akhir Import</h2>
          <p>Seluruh data telah diperiksa. Pastikan hasil akhir sudah sesuai sebelum menyimpan perubahan.</p>
        </div>
        <div className="classification-status"><CheckCircle2 size={15} /> Semua keputusan telah diselesaikan</div>
      </header>
      <div className="final-file-info"><span>Nama file: <strong>KOP GW Periode II Apr 2026.xlsx</strong></span><span>Sheet: <strong>KOP</strong></span><span>Periode: <strong>II April 2026</strong></span><span>Total record awal: <strong>128</strong></span></div>
      <div className="classification-stats classification-stats--final">
        <div className="is-new"><span>Data Baru</span><strong>102</strong><small>Akan ditambahkan</small></div>
        <div className="is-revision"><span>Revisi</span><strong>6</strong><small>Data lama akan diperbarui</small></div>
        <div><span>Dilewati</span><strong>20</strong><small>Tidak akan disimpan</small></div>
        <div className="is-processed"><span>Total Diproses</span><strong>108</strong><small>102 baru + 6 revisi</small></div>
      </div>
      <div className="classification-table final-table">
        <table>
          <thead><tr><th>No.</th><th>Tanggal</th><th>PIC</th><th>Departemen</th><th>No. Akun</th><th>Nama Akun</th><th>Keterangan</th><th>Debet</th><th>Tindakan Final</th><th>Perubahan</th></tr></thead>
          <tbody>
            {IMPORT_FINAL_ROWS.map((row) => (
              <tr key={row.id}><td>{String(row.id).padStart(2, '0')}</td><td>{row.date}</td><td>{row.pic}</td><td>{row.department}</td><td>{row.accountNumber}</td><td>{row.accountName}</td><td>{row.description}</td><td>{formatNumber(row.debit)}</td><td><span className={`final-action final-action--${row.finalAction}`}>{row.finalAction === 'new' ? 'Tambah Data Baru' : 'Terapkan Revisi'}</span></td><td>{row.finalAction === 'new' ? 'Record baru' : 'Nilai lama → nilai baru'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="final-notice"><div><strong>Perubahan yang akan disimpan</strong><span>102 record baru akan ditambahkan. • 6 record lama akan diperbarui. • 20 record tidak akan diproses.</span></div><p><AlertCircle size={15} /> Pastikan seluruh perubahan sudah sesuai. Proses import akan menyimpan data ke database.</p></div>
      <footer className="import-modal__footer">
        <ModalButton onClick={onBack} variant="secondary">Kembali ke Hasil Pemeriksaan</ModalButton>
        <div className="import-modal__footer-group"><span>102 data baru • 6 revisi</span><ModalButton icon={Database} onClick={onImport}>Import 108 Record</ModalButton></div>
      </footer>
    </div>
  );
}

FinalPreviewContent.propTypes = {
  onBack: PropTypes.func.isRequired,
  onImport: PropTypes.func.isRequired,
};

function ImportValidationModal({
  fileName = IMPORT_FILE_METADATA.fileName,
  initialScenario = "valid",
  onChooseFile,
  onClose,
  onComplete,
}) {
  const flow = useImportValidationFlow(initialScenario);
  const isWide = flow.state === IMPORT_FLOW_STATES.MANUAL_SELECTION;

  let content;

  switch (flow.state) {
    case IMPORT_FLOW_STATES.LOADING:
      content = <LoadingContent />;
      break;
    case IMPORT_FLOW_STATES.TABLE_ERROR:
      content = <TableErrorContent fileName={fileName} onCancel={onClose} onManualSelection={flow.goToManualSelection} />;
      break;
    case IMPORT_FLOW_STATES.MANUAL_SELECTION:
      content = <ManualSelectionContent fileName={fileName} onCancel={onClose} onUseStructure={flow.goToPreview} />;
      break;
    case IMPORT_FLOW_STATES.INVALID_DATA:
      content = <InvalidDataContent onCancel={onClose} onResolveAll={flow.resolveAllProblems} onResolveProblem={flow.resolveProblem} onSubmit={flow.submitDataValidation} unresolvedProblems={flow.unresolvedProblems} />;
      break;
    case IMPORT_FLOW_STATES.CLASSIFICATION:
      content = <ClassificationContent decisions={flow.classificationDecisions} onBack={onClose} onDecide={flow.decideClassification} onFinal={flow.goToFinalPreview} />;
      break;
    case IMPORT_FLOW_STATES.FINAL_PREVIEW:
      content = <FinalPreviewContent onBack={flow.goBackToClassification} onImport={onComplete} />;
      break;
    default:
      content = <PreviewContent fileName={fileName} onChangeFile={onChooseFile} onContinue={flow.goToInvalidData} />;
  }

  return <ModalShell onClose={onClose} wide={isWide}>{content}</ModalShell>;
}

ImportValidationModal.propTypes = {
  fileName: PropTypes.string,
  initialScenario: PropTypes.oneOf(["valid", "format-error"]),
  onChooseFile: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  onComplete: PropTypes.func.isRequired,
};

export default ImportValidationModal;
