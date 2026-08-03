import { useRef, useState } from "react";

function useFileImport({ onFileSelected = null } = {}) {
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

    onFileSelected?.(selectedFile);
    event.target.value = "";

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
  };
}

export default useFileImport;
