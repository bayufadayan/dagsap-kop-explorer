import { useState } from "react";
import { FileSpreadsheet, Table2 } from "lucide-react";

import { KOP_IMPORT_COLUMNS } from "../../../constants/importValidation";
import { formatValue } from "../../../utils/importValidationUtils";
import ModalButton from "../components/ModalButton";
import ValidationProgress from "../components/ValidationProgress";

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
  const [headerRow, setHeaderRow] = useState(
    session?.headerRowNumber || null,
  );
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
    selectedPreview.find(({ rowNumber }) => rowNumber === headerRow)?.values ||
    [];
  const mappingComplete = KOP_IMPORT_COLUMNS.every(([field]) => {
    return Number.isInteger(columnMapping[field]);
  });
  const isReady = Boolean(
    selectedSheet &&
      (needsSheet ||
        (headerRow &&
          (!needsMapping || mappingComplete) &&
          (!needsBoundary || (lastRow && lastRow > headerRow)))),
  );

  let instructionTitle = "Pilih Baris Header";
  let instructionDescription = "Klik nomor baris yang menjadi header tabel.";

  if (needsSheet) {
    instructionTitle = "Pilih Sheet";
    instructionDescription = "Pilih sheet yang berisi tabel KOP.";
  } else if (needsMapping) {
    instructionTitle = "Pasangkan Kolom";
    instructionDescription = "Tentukan kolom Excel untuk setiap field wajib.";
  } else if (needsBoundary) {
    instructionTitle = "Pilih Baris Akhir";
    instructionDescription =
      "Klik baris atau masukkan nomor baris terakhir.";
  }

  const selectSheet = (sheetName) => {
    setSelectedSheet(sheetName);
    setHeaderRow(null);
    setLastRow(null);
    setColumnMapping({});
  };

  const selectRow = (rowNumber) => {
    if (needsHeader || (!headerRow && !needsBoundary)) {
      setHeaderRow(rowNumber);
      setLastRow(null);
      setColumnMapping({});
      return;
    }

    if (needsBoundary && rowNumber > headerRow) {
      setLastRow(rowNumber);
    }
  };

  const updateColumnMapping = (field, columnIndex) => {
    setColumnMapping((current) => ({
      ...current,
      [field]: Number(columnIndex),
    }));
  };

  const submitSelection = () => {
    const selection = { sheetName: selectedSheet };

    if (!needsSheet && headerRow) {
      selection.headerRowNumber = headerRow;
    }

    if (needsMapping) {
      selection.columnMapping = columnMapping;
    }

    if (needsBoundary) {
      selection.endRowNumber = Number(lastRow);
    }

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
            <strong>{instructionTitle}</strong>
            <small>{instructionDescription}</small>
          </div>
          {needsBoundary && (
            <label className="manual-workspace__end-row">
              <span>Nomor baris akhir</span>
              <input
                min={(headerRow || 0) + 1}
                type="number"
                value={lastRow || ""}
                onChange={(event) => {
                  setLastRow(Number(event.target.value) || null);
                }}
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
                onClick={() => selectSheet(name)}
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
                {selectedPreview.map(({ rowNumber, values }) => {
                  const isHeader = rowNumber === headerRow;
                  const isInRange =
                    headerRow &&
                    lastRow &&
                    rowNumber > headerRow &&
                    rowNumber <= lastRow;
                  const isLastRow = rowNumber === lastRow;
                  const rowClass = [
                    isHeader ? "is-header" : "",
                    isInRange ? "is-range" : "",
                    isLastRow ? "is-last" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <tr className={rowClass} key={rowNumber}>
                      <th>
                        <button
                          type="button"
                          onClick={() => selectRow(rowNumber)}
                        >
                          {rowNumber}
                        </button>
                      </th>
                      {Array.from({ length: 15 }, (_, index) => (
                        <td key={index} title={formatValue(values[index])}>
                          {formatValue(values[index])}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {needsMapping && (
            <div className="manual-mapping">
              <p>Pasangkan semua field wajib dengan kolom pada baris header.</p>
              <div>
                {KOP_IMPORT_COLUMNS.map(([field, label]) => (
                  <label key={field}>
                    <span>{label}</span>
                    <select
                      aria-label={`Kolom untuk ${label}`}
                      value={columnMapping[field] ?? ""}
                      onChange={(event) => {
                        updateColumnMapping(field, event.target.value);
                      }}
                    >
                      <option value="">Pilih kolom</option>
                      {headerValues.map((value, index) => {
                        const usedByAnotherField = Object.entries(
                          columnMapping,
                        ).some(([mappedField, mappedIndex]) => {
                          return mappedField !== field && mappedIndex === index;
                        });

                        return (
                          <option
                            disabled={usedByAnotherField}
                            key={index}
                            value={index}
                          >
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
        <div>
          <dt>Sheet</dt>
          <dd>{selectedSheet || "Belum dipilih"}</dd>
        </div>
        <div>
          <dt>Header</dt>
          <dd>{headerRow ? `Baris ${headerRow}` : "Belum dipilih"}</dd>
        </div>
        <div>
          <dt>Mapping</dt>
          <dd>
            {needsMapping
              ? `${Object.keys(columnMapping).length}/${KOP_IMPORT_COLUMNS.length} kolom`
              : "Otomatis"}
          </dd>
        </div>
        <div>
          <dt>Baris akhir</dt>
          <dd>
            {needsBoundary
              ? lastRow
                ? `Baris ${lastRow}`
                : "Belum dipilih"
              : "Dideteksi otomatis"}
          </dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{isReady ? "Siap digunakan" : "Belum lengkap"}</dd>
        </div>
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

export default ManualSelectionContent;
