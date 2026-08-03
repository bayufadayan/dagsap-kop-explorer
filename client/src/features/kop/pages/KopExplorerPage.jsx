import { useState } from "react";
import { FileSpreadsheet, RefreshCw } from "lucide-react";

import MainLayout from "../../../layouts/MainLayout";
import Button from "../../../components/ui/Button";
import AppToolbar from "../components/AppToolbar";
import ImportValidationModal from "../components/import-validation/ImportValidationModal";
import KopDataView from "../components/KopDataView";
import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_MB,
} from "../constants/fileValidation";
import useFileImport from "../hooks/useFileImport";
import useKopRecords from "../hooks/useKopRecords";
import "./KopExplorerPage.css";

function KopExplorerPage() {
  const [activeToolbarItem, setActiveToolbarItem] = useState(null);
  const [importFile, setImportFile] = useState(null);
  const {
    data: kopData,
    error: recordsError,
    isLoading: isLoadingRecords,
    refresh: refreshRecords,
  } = useKopRecords();
  const hasData = kopData.length > 0;

  const handleFileSelected = (selectedFile) => {
    setImportFile(selectedFile);
  };

  const { fileInputRef, handleFileChange, openFilePicker } = useFileImport({
    onFileSelected: handleFileSelected,
  });

  const handleChangeFile = () => {
    setImportFile(null);
    openFilePicker();
  };

  const handleImportComplete = async () => {
    await refreshRecords();
    setImportFile(null);
    setActiveToolbarItem(null);
  };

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
        <KopDataView data={kopData} onRefresh={refreshRecords} />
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
              {isLoadingRecords
                ? "Memuat data KOP dari server..."
                : "Silakan klik tombol Impor Data untuk mulai melihat dan menelusuri data KOP."}
            </p>

            <div className="kop-empty-state__action">
              <Button icon={FileSpreadsheet} onClick={openFilePicker}>
                Import Excel
              </Button>

              <p className="kop-empty-state__hint">
                Mendukung file {ALLOWED_EXTENSIONS.join(" dan ")}
                <span aria-hidden="true">&bull;</span>
                Maksimal {MAX_FILE_SIZE_MB} MB
              </p>

              {recordsError && (
                <div className="kop-empty-state__error" role="alert">
                  <span>{recordsError}</span>
                  <button type="button" onClick={refreshRecords}>
                    <RefreshCw aria-hidden="true" size={14} />
                    Coba lagi
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {importFile && (
        <ImportValidationModal
          file={importFile}
          onChooseFile={handleChangeFile}
          onClose={() => setImportFile(null)}
          onComplete={handleImportComplete}
        />
      )}
    </MainLayout>
  );
}

export default KopExplorerPage;
