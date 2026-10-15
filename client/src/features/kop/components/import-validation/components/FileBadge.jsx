import { CheckCircle2 } from "lucide-react";

function FileBadge() {
  return (
    <div className="import-modal__file-badge">
      <CheckCircle2 aria-hidden="true" size={16} strokeWidth={2.1} />
      File berhasil dibaca
    </div>
  );
}

export default FileBadge;
