import { useRef } from "react";
import { FileSpreadsheet } from "lucide-react";

import Button from "../components/ui/Button";
import "./KopExplorerPage.css";

function KopExplorerPage() {
  const fileInputRef = useRef(null);

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  return (
    <section className="kop-empty-state" aria-labelledby="kop-title">
      <div className="kop-empty-state__content">
        <div className="document-mark" aria-hidden="true">
          <span className="document-mark__sheet document-mark__sheet--back" />
          <span className="document-mark__sheet document-mark__sheet--front">
            <i />
            <i />
            <i />
          </span>
        </div>

        <h1 className="kop-empty-state__title" id="kop-title">
          <span>KOP</span> Explorer
        </h1>

        <p className="kop-empty-state__description">
          Silakan klik tombol Impor Data untuk mulai melihat dan menelusuri data KOP.
        </p>

        <div className="kop-empty-state__action">
          <input
            ref={fileInputRef}
            className="kop-empty-state__input"
            type="file"
            accept=".xlsx,.xls"
            aria-label="Pilih file Excel"
          />

          <Button icon={FileSpreadsheet} onClick={openFilePicker}>
            Import Excel
          </Button>

          <p className="kop-empty-state__hint">
            Mendukung file .xlsx dan .xls
            <span aria-hidden="true">•</span>
            Maksimal 5 MB
          </p>
        </div>
      </div>
    </section>
  );
}

export default KopExplorerPage;
