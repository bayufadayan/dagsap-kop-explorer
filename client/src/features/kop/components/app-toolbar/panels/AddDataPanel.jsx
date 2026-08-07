import { FileSpreadsheet, Info, Plus } from "lucide-react";

import PanelButton from "./PanelButton";
import PanelLayout from "./PanelLayout";

function AddDataPanel({ onImportExcel }) {
  return (
    <PanelLayout title="Tambah Data" description="Tambahkan data KOP melalui alur yang tersedia.">
      <PanelButton icon={FileSpreadsheet} onClick={onImportExcel} variant="secondary">
        Import Excel
      </PanelButton>
      <PanelButton disabled icon={Plus} variant="secondary">
        Input Manual
      </PanelButton>
      <p className="app-toolbar-panel__notice">
        <Info aria-hidden="true" size={14} />
        Input manual menunggu endpoint create record dari backend.
      </p>
    </PanelLayout>
  );
}

export default AddDataPanel;
