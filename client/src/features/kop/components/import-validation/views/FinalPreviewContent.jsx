import { AlertCircle, CheckCircle2, Database } from "lucide-react";

import {
  formatValue,
  getRowData,
} from "../../../utils/importValidationUtils";
import ModalButton from "../components/ModalButton";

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
  const processedRows = rows.filter((row) => {
    return !["ignore", "skip"].includes(row.resolutionAction);
  });
  const newRows = processedRows.filter((row) => {
    return (
      row.classification === "new" || row.resolutionAction === "create_new"
    );
  }).length;
  const revisionRows = processedRows.length - newRows;
  const skippedRows = rows.length - processedRows.length;

  return (
    <div className="import-modal__body import-modal__body--final">
      <header className="import-modal__heading import-modal__heading--row">
        <div>
          <h2 id="import-modal-title">Pratinjau Akhir Import</h2>
          <p>
            Seluruh data telah diperiksa. Pastikan hasil akhir sudah sesuai
            sebelum menyimpan perubahan.
          </p>
        </div>
        <div className="classification-status">
          <CheckCircle2 size={15} /> Siap disimpan ke database
        </div>
      </header>

      <div className="final-file-info">
        <span>
          Nama file: <strong>{fileName}</strong>
        </span>
        <span>
          Sheet: <strong>{session?.selectedSheet}</strong>
        </span>
        <span>
          Total record: <strong>{summary?.totalRows || rows.length}</strong>
        </span>
      </div>

      <div className="classification-stats classification-stats--final">
        <div className="is-new">
          <span>Data Baru</span>
          <strong>{newRows}</strong>
          <small>Akan ditambahkan</small>
        </div>
        <div className="is-revision">
          <span>Revisi</span>
          <strong>{revisionRows}</strong>
          <small>Data lama diperbarui</small>
        </div>
        <div>
          <span>Dilewati</span>
          <strong>{skippedRows}</strong>
          <small>Tidak akan disimpan</small>
        </div>
        <div className="is-processed">
          <span>Total Diproses</span>
          <strong>{processedRows.length}</strong>
          <small>
            {newRows} baru + {revisionRows} revisi
          </small>
        </div>
      </div>

      <div className="classification-table final-table">
        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>Tanggal</th>
              <th>PIC</th>
              <th>Departemen</th>
              <th>No. Akun</th>
              <th>Nama Akun</th>
              <th>Keterangan</th>
              <th>Debet</th>
              <th>Tindakan Final</th>
              <th>Perubahan</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 20).map((row) => {
              const rowData = getRowData(row);
              const isSkipped = ["ignore", "skip"].includes(
                row.resolutionAction,
              );
              const isRevision = [
                "apply_revision",
                "make_revision",
                "replace",
              ].includes(row.resolutionAction);

              let finalAction = "Tambah Data Baru";
              let changeDescription = "Record baru";

              if (isSkipped) {
                finalAction = "Dilewati";
                changeDescription = "Tidak diproses";
              } else if (isRevision) {
                finalAction = "Terapkan Revisi";
                changeDescription = "Record lama diperbarui";
              }

              return (
                <tr key={row.id}>
                  <td>{row.excelRowNumber}</td>
                  <td>{formatValue(rowData.tanggal)}</td>
                  <td>{formatValue(rowData.pic)}</td>
                  <td>{formatValue(rowData.departement)}</td>
                  <td>{formatValue(rowData.no_akun)}</td>
                  <td>{formatValue(rowData.nama_akun)}</td>
                  <td>{formatValue(rowData.keterangan)}</td>
                  <td>{formatValue(rowData.debet)}</td>
                  <td>
                    <span
                      className={`final-action final-action--${isRevision ? "revision" : "new"}`}
                    >
                      {finalAction}
                    </span>
                  </td>
                  <td>{changeDescription}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="final-notice">
        <div>
          <strong>Perubahan yang akan disimpan</strong>
          <span>
            {newRows} record baru • {revisionRows} revisi • {skippedRows} dilewati
          </span>
        </div>
        <p>
          <AlertCircle size={15} /> Proses berikutnya benar-benar menyimpan
          perubahan ke database.
        </p>
      </div>

      <footer className="import-modal__footer">
        <div className="import-modal__footer-group">
          <ModalButton disabled={isBusy} onClick={onChangeFile} variant="text">
            Ganti File
          </ModalButton>
          <ModalButton disabled={isBusy} onClick={onBack} variant="secondary">
            Kembali ke Hasil Pemeriksaan
          </ModalButton>
        </div>
        <div className="import-modal__footer-group">
          <span>{processedRows.length} record diproses</span>
          <ModalButton disabled={isBusy} icon={Database} onClick={onImport}>
            Import {processedRows.length} Record
          </ModalButton>
        </div>
      </footer>
    </div>
  );
}

export default FinalPreviewContent;
