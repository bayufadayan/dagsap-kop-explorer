import "./ExplorerCommandBar.css";

import {
  Bookmark,
  Download,
  FileSpreadsheet,
  FlaskConical,
  History,
  Link2,
  NotebookPen,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Trash2,
} from "lucide-react";

import { getResetModes } from "../explorer/helper/resetState";

export default function ExplorerCommandBar({
  user,
  onImport,
  onExport,
  onShares,
  onViews,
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
          <a href="/mode-sementara" target="_blank" rel="noopener noreferrer">
            <FlaskConical size={18} />
            <span>Mode Sementara</span>
          </a>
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
        {section !== "settings" && permissions.includes("explorer.view") && <a href="/kasbon"><NotebookPen size={18} /><span>Kasbon</span></a>}
        {section !== "settings" && permissions.includes("shares.manage") && user?.accessType === "user" && (
          <button type="button" onClick={onShares}>
            <Link2 size={18} />
            <span>Bagikan</span>
          </button>
        )}
        {section !== "data" && (permissions.includes("masters.manage") || permissions.some((permission) => permission.startsWith("masters.reset.")) ? (
          <a href="/master-data"><Settings2 size={18} /><span>Master data</span></a>
        ) : (
          <span className="kop-command-disabled" title="Membutuhkan permission masters.manage" aria-disabled="true"><Settings2 size={18} /><span>Master data</span></span>
        ))}
        {section !== "data" && user?.accessType === "user" && permissions.includes("users.permissions.manage") && (
          <a href="/kelola-akses"><ShieldCheck size={18} /><span>Kelola akun dan akses</span></a>
        )}
        {section !== "data" && user?.accessType === "user" && permissions.includes("sessions.view") && (
          <a href="/riwayat-sesi"><History size={18} /><span>Riwayat Sesi</span></a>
        )}
        {section !== "data" && user?.accessType === "user" && permissions.includes("imports.upload_history.view") && (
          <a href="/riwayat-upload"><History size={18} /><span>Riwayat Upload</span></a>
        )}
        {section !== "data" && <span className="kop-command-divider" role="separator" />}
        {section !== "data" && permissions.includes("transactions.restore") && (
          <a href="/transaksi-terhapus">
            <Trash2 size={18} />
            <span>Terhapus</span>
          </a>
        )}
        {section !== "data" && permissions.includes("imports.rollback") && (
          <a href="/rollback">
            <RotateCcw size={18} />
            <span>Rollback</span>
          </a>
        )}
        {section !== "data" && getResetModes(user).length > 0 && (
          <a href="/reset-transaksi">
            <Trash2 size={18} />
            <span>Reset transaksi</span>
          </a>
        )}
      </nav>
    </div>
  );
}
