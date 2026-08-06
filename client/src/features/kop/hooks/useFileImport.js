import { useRef, useState } from "react";

function useFileImport({ onFileSelected = null } = {}) {
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);

  const openFilePicker = () => {
    if (!fileInputRef.current) return;

    fileInputRef.current.value = "";
    fileInputRef.current.click();
  };

  const resetFile = () => {
    setFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0] ?? null;

    event.target.value = "";

    setFile(selectedFile);

    if (!selectedFile) {
      return;
    }

    onFileSelected?.(selectedFile);

    if (import.meta.env.DEV) {
      console.log("Selected file:", {
        name: selectedFile.name,
        size: selectedFile.size,
        type: selectedFile.type,
      });
    }

    // Parsing dan validasi backend sengaja belum diintegrasikan.
  };

  return {
    file,
    fileInputRef,
    handleFileChange,
    openFilePicker,
    resetFile,
  };
}

export default useFileImport;
