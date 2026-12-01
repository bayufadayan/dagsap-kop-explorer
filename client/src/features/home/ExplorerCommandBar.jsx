import "./ExplorerCommandBar.css";

import {
  Bookmark,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Link2,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Trash2,
} from "lucide-react";

import { getResetModes } from "../explorer/helper/resetState";

export default function ExplorerCommandBar({
  user,
  onImport,
  onSandbox,
  onExport,
  onTrash,
  onRollback,
  onReset,
  onShares,
  onViews,
  onSettings,
  onAccess,
  showExport = true,
  section = "all",
}) {
  const permissions = user?.permissions || [];

  return (
    <div className="kop-command-shell">
      <nav className="kop-command-bar" aria-label="Aksi Data Explorer">
        {section !== "settings" && (permissions.includes("imports.create") ? (
          <button type="button" className="kop-command-primary" onClick={onImport}>
            <FileSpreadsheet size={18} />
            <span>Import KOP via Excel</span>
          </button>
        ) : (
          <span
            className="kop-command-disabled"
            title="Membutuhkan permission imports.create"
            aria-disabled="true"
          >
            <FileSpreadsheet size={18} />
            <span>Import KOP via Excel</span>
          </span>
        ))}
        {section !== "data" && permissions.includes("explorer.sandbox") && (
          <button type="button" onClick={onSandbox}>
            <FlaskConical size={18} />
            <span>Data sementara</span>
          </button>
        )}
        {section !== "settings" && showExport && permissions.includes("explorer.export") && (
          <button type="button" onClick={onExport}>
            <Download size={18} />
            <span>Export</span>
          </button>
        )}
        {section !== "settings" && <span className="kop-command-divider" aria-hidden="true" />}
        {section !== "settings" && permissions.includes("views.manage") && (
          <button type="button" onClick={onViews}>
            <Bookmark size={18} />
            <span>Saved view</span>
          </button>
        )}
        {section !== "settings" && permissions.includes("shares.manage") && user?.accessType === "user" && (
          <button type="button" onClick={onShares}>
            <Link2 size={18} />
            <span>Bagikan</span>
          </button>
        )}
        {section !== "data" && permissions.includes("transactions.restore") && (
          <button type="button" onClick={onTrash}>
            <Trash2 size={18} />
            <span>Terhapus</span>
          </button>
        )}
        {section !== "data" && permissions.includes("imports.rollback") && (
          <button type="button" onClick={onRollback}>
            <RotateCcw size={18} />
            <span>Rollback</span>
          </button>
        )}
        {section !== "data" && getResetModes(user).length > 0 && (
          <button type="button" onClick={onReset}>
            <Trash2 size={18} />
            <span>Reset transaksi</span>
          </button>
        )}
        {section !== "data" && user?.accessType === "user" && permissions.includes("users.permissions.manage") && (
          <button type="button" onClick={onAccess}>
            <ShieldCheck size={18} />
            <span>Kelola akun dan akses</span>
          </button>
        )}
        {section !== "data" && (permissions.includes("masters.manage") ? (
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
        ))}
      </nav>
    </div>
  );
}
