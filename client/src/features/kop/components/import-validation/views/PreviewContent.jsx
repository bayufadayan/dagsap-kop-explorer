import { SearchCheck } from "lucide-react";

import FileBadge from "../components/FileBadge";
import MetadataStrip from "../components/MetadataStrip";
import ModalButton from "../components/ModalButton";
import PreviewTable from "../components/PreviewTable";
import ValidationProgress from "../components/ValidationProgress";

function PreviewContent({
  fileName,
  isBusy,
  onChangeFile,
  onContinue,
  rows,
  session,
}) {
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

export default PreviewContent;
