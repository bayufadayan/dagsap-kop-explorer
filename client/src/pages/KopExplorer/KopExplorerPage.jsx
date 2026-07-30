import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";

import MainLayout from "../../components/layout/MainLayout";
import Button from "../../components/ui/Button";
import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_MB,
} from "../../constants/fileValidation";
import useFileImport from "./hooks/useFileImport";
import "./KopExplorerPage.css";

function KopExplorerPage() {
  const [activeToolbarItem, setActiveToolbarItem] = useState(null);
  const { fileInputRef, handleFileChange, openFilePicker } = useFileImport();

  return (
    <MainLayout
      activeItem={activeToolbarItem}
      onImportExcel={openFilePicker}
      onToolbarItemClick={setActiveToolbarItem}
    >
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
              accept={ALLOWED_EXTENSIONS.join(",")}
              aria-label="Pilih file Excel"
              onChange={handleFileChange}
            />

            <Button icon={FileSpreadsheet} onClick={openFilePicker}>
              Import Excel
            </Button>

            <p className="kop-empty-state__hint">
              Mendukung file {ALLOWED_EXTENSIONS.join(" dan ")}
              <span aria-hidden="true">•</span>
              Maksimal {MAX_FILE_SIZE_MB} MB
            </p>
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default KopExplorerPage;
