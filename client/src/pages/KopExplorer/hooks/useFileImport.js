import { useRef, useState } from "react";

function useFileImport() {
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0] ?? null;

    setFile(selectedFile);

    if (!selectedFile) {
      return;
    }

    if (import.meta.env.DEV) {
      console.log("Selected file:", {
        name: selectedFile.name,
        size: selectedFile.size,
        type: selectedFile.type,
      });
    }

    // TODO: Validasi 1 - File Compatibility Check
    // 1. Extension check (.xlsx/.xls)
    // 2. MIME type check
    // 3. SheetJS parsing attempt
    // 4. File size check
    // Setiap failure routing ke modal error yang berbeda
  };

  return {
    file,
    fileInputRef,
    handleFileChange,
    openFilePicker,
  };
}

export default useFileImport;
