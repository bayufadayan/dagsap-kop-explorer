import "./ExplorerCommandBar.css";

import {
  Bookmark,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Link2,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";

export default function ExplorerCommandBar({
  user,
  showAdvanced,
  onImport,
  onSandbox,
  onExport,
  onTrash,
  onRollback,
  onShares,
  onFilters,
  onViews,
  onSettings,
}) {
  const permissions = user?.permissions || [];

  return (
    <div className="kop-command-shell">
      <nav className="kop-command-bar" aria-label="Aksi Data Explorer">
        {permissions.includes("imports.create") ? (
          <button type="button" className="kop-command-primary" onClick={onImport}>
            <FileSpreadsheet size={18} />
            <span>Periksa Excel</span>
          </button>
        ) : (
          <span
            className="kop-command-disabled"
            title="Membutuhkan permission imports.create"
            aria-disabled="true"
          >
            <FileSpreadsheet size={18} />
            <span>Periksa Excel</span>
          </span>
        )}
        {permissions.includes("explorer.sandbox") && (
          <button type="button" onClick={onSandbox}>
            <FlaskConical size={18} />
            <span>Data sementara</span>
          </button>
        )}
        {permissions.includes("explorer.export") && (
          <button type="button" onClick={onExport}>
            <Download size={18} />
            <span>Export</span>
          </button>
        )}
        <span className="kop-command-divider" aria-hidden="true" />
        <button
          type="button"
          className={showAdvanced ? "kop-command-active" : ""}
          aria-expanded={showAdvanced}
          onClick={onFilters}
        >
          <SlidersHorizontal size={18} />
          <span>Filter</span>
        </button>
        {permissions.includes("views.manage") && (
          <button type="button" onClick={onViews}>
            <Bookmark size={18} />
            <span>Saved view</span>
          </button>
        )}
        {permissions.includes("shares.manage") && user?.accessType === "user" && (
          <button type="button" onClick={onShares}>
            <Link2 size={18} />
            <span>Bagikan</span>
          </button>
        )}
        {permissions.includes("transactions.restore") && (
          <button type="button" onClick={onTrash}>
            <Trash2 size={18} />
            <span>Terhapus</span>
          </button>
        )}
        {permissions.includes("imports.rollback") && (
          <button type="button" onClick={onRollback}>
            <RotateCcw size={18} />
            <span>Rollback</span>
          </button>
        )}
        {permissions.includes("masters.manage") ? (
          <button type="button" onClick={onSettings}>
            <Settings2 size={18} />
            <span>Master data</span>
          </button>
        ) : (
          <span
            className="kop-command-disabled"
            title="Membutuhkan permission masters.manage"
            aria-disabled="true"
          >
            <Settings2 size={18} />
            <span>Master data</span>
          </span>
        )}
      </nav>
    </div>
  );
}
