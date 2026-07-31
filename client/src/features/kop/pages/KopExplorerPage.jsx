import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";

import MainLayout from "../../../layouts/MainLayout";
import Button from "../../../components/ui/Button";
import AppToolbar from "../components/AppToolbar";
import KopDataView from "../components/KopDataView";
import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_MB,
} from "../constants/fileValidation";
import { kopDummyData } from "../data/kopDummyData";
import useFileImport from "../hooks/useFileImport";
import "./KopExplorerPage.css";

function KopExplorerPage() {
  const [activeToolbarItem, setActiveToolbarItem] = useState(null);
  // Ubah menjadi false untuk melihat empty state.
  const [hasData] = useState(false);
  const { fileInputRef, handleFileChange, openFilePicker } = useFileImport();

  return (
    <MainLayout
      headerTitle={hasData ? "KOP Explorer" : null}
      toolbar={
        <AppToolbar
          activeItem={activeToolbarItem}
          onImportExcel={openFilePicker}
          onItemClick={setActiveToolbarItem}
        />
      }
    >
      <input
        ref={fileInputRef}
        className="kop-empty-state__input"
        type="file"
        accept={ALLOWED_EXTENSIONS.join(",")}
        aria-label="Pilih file Excel"
        onChange={handleFileChange}
      />

      {hasData ? (
        <KopDataView data={kopDummyData} />
      ) : (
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
      )}
    </MainLayout>
  );
}

export default KopExplorerPage;
