import { AlertCircle, Trash2 } from "lucide-react";

import { KOP_IMPORT_COLUMNS } from "../../../constants/importValidation";
import InvalidRow from "../components/InvalidRow";
import ModalButton from "../components/ModalButton";
import ValidationProgress from "../components/ValidationProgress";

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
          <p>
            Kami menemukan record dengan nilai kosong atau tidak sesuai format.
          </p>
          <strong>
            Perbaiki sel merah lalu simpan, atau hapus record dari proses.
          </strong>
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
              {KOP_IMPORT_COLUMNS.map(([, label]) => (
                <th key={label}>{label}</th>
              ))}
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
        <strong>
          {rows.length} record harus diselesaikan sebelum proses dilanjutkan.
        </strong>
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

export default InvalidDataContent;
