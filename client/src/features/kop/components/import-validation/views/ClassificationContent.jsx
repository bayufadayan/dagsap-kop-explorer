import { useState } from "react";
import { ArrowRight, Check, CheckCircle2 } from "lucide-react";

import {
  CLASSIFICATION_LABELS,
  DECISION_CLASSIFICATIONS,
} from "../../../constants/importValidation";
import {
  formatValue,
  getRowData,
} from "../../../utils/importValidationUtils";
import ModalButton from "../components/ModalButton";
import ResolutionControl from "../components/ResolutionControl";
import ValidationProgress from "../components/ValidationProgress";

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
  const pendingRows = rows.filter((row) => {
    return (
      DECISION_CLASSIFICATIONS.includes(row.classification) &&
      !row.resolutionAction
    );
  });
  const visibleRows = activeFilter === "review" ? pendingRows : rows;
  const decisionTotal = rows.filter((row) => {
    return DECISION_CLASSIFICATIONS.includes(row.classification);
  }).length;
  const resolvedTotal = decisionTotal - pendingRows.length;
  const progressPercentage = decisionTotal
    ? (resolvedTotal / decisionTotal) * 100
    : 100;

  return (
    <div className="import-modal__body import-modal__body--classification">
      <ValidationProgress currentStep={3} />
      <header className="import-modal__heading import-modal__heading--row">
        <div>
          <h2 id="import-modal-title">Hasil Pemeriksaan Data</h2>
          <p>
            Data telah dibandingkan dengan record tersimpan. Tentukan tindakan
            untuk setiap hasil yang memerlukan keputusan.
          </p>
        </div>
        <div className="classification-status">
          <CheckCircle2 size={15} /> Validasi data selesai
        </div>
      </header>

      <div className="classification-stats">
        <div>
          <span>Total Record</span>
          <strong>{summary?.totalRows || rows.length}</strong>
          <small>Semua data</small>
        </div>
        <div className="is-new">
          <span>Data Baru</span>
          <strong>{summary?.newRows || 0}</strong>
          <small>Siap diimpor</small>
        </div>
        <div>
          <span>Data Duplikat</span>
          <strong>{summary?.duplicateRows || 0}</strong>
          <small>Perlu keputusan</small>
        </div>
        <div className="is-revision">
          <span>Kandidat Revisi</span>
          <strong>{summary?.revisionCandidateRows || 0}</strong>
          <small>Perlu diperiksa</small>
        </div>
        <div className="is-ambiguous">
          <span>Data Ambigu</span>
          <strong>{summary?.ambiguousCandidateRows || 0}</strong>
          <small>Perlu dipilih</small>
        </div>
      </div>

      <div className="classification-toolbar">
        <div>
          <button
            className={activeFilter === "all" ? "is-active" : ""}
            type="button"
            onClick={() => setActiveFilter("all")}
          >
            Semua ({rows.length})
          </button>
          <button
            className={activeFilter === "review" ? "is-active" : ""}
            type="button"
            onClick={() => setActiveFilter("review")}
          >
            Perlu Ditinjau ({pendingRows.length})
          </button>
        </div>
        {pendingRows.length > 0 && (
          <span>{pendingRows.length} keputusan pengguna tersisa</span>
        )}
      </div>

      <div className="classification-table">
        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>Tanggal</th>
              <th>PIC</th>
              <th>Departemen</th>
              <th>No. Akun</th>
              <th>Nama Akun</th>
              <th>Hasil Pemeriksaan</th>
              <th>Keterangan</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => {
              const rowData = getRowData(row);
              const matchCount = row.matchedRecordIds?.length || 0;
              const needsDecision = DECISION_CLASSIFICATIONS.includes(
                row.classification,
              );

              return (
                <tr key={row.id}>
                  <td>{row.excelRowNumber}</td>
                  <td>{formatValue(rowData.tanggal)}</td>
                  <td>{formatValue(rowData.pic)}</td>
                  <td>{formatValue(rowData.departement)}</td>
                  <td>{formatValue(rowData.no_akun)}</td>
                  <td>{formatValue(rowData.nama_akun)}</td>
                  <td>
                    <span
                      className={`classification-badge classification-badge--${row.classification}`}
                    >
                      {CLASSIFICATION_LABELS[row.classification]}
                    </span>
                  </td>
                  <td>
                    {row.resolutionAction
                      ? `Keputusan: ${row.resolutionAction}`
                      : `${matchCount} record cocok ditemukan`}
                  </td>
                  <td>
                    {row.resolutionAction ? (
                      <span className="classification-decided">
                        <Check size={13} /> Selesai
                      </span>
                    ) : needsDecision ? (
                      <ResolutionControl
                        isBusy={isBusy}
                        onResolve={onResolve}
                        row={row}
                      />
                    ) : (
                      <span className="classification-decided">
                        <Check size={13} /> Otomatis
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="classification-progress">
        <strong>
          {resolvedTotal} dari {decisionTotal} keputusan telah diselesaikan
        </strong>
        <span>
          <i style={{ width: `${progressPercentage}%` }} />
        </span>
      </div>

      <footer className="import-modal__footer">
        <ModalButton disabled={isBusy} onClick={onChangeFile} variant="text">
          Ganti File
        </ModalButton>
        <ModalButton disabled={isBusy} onClick={onCancel} variant="secondary">
          Keluar
        </ModalButton>
        <ModalButton
          disabled={pendingRows.length > 0 || isBusy}
          icon={ArrowRight}
          onClick={onFinal}
        >
          Lanjut ke Final Preview
        </ModalButton>
      </footer>
    </div>
  );
}

export default ClassificationContent;
