import { Table2 } from "lucide-react";

import ModalButton from "../components/ModalButton";
import ValidationProgress from "../components/ValidationProgress";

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
        <strong>
          Pilih sheet dan batas tabel secara manual untuk melanjutkan.
        </strong>
        <small>
          File sudah tersimpan pada session dan tidak perlu diunggah ulang.
        </small>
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

export default TableErrorContent;
