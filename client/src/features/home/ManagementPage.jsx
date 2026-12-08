import "./ManagementPage.css";

import { useQueryClient } from "@tanstack/react-query";

import SessionLogPage from "../access/SessionLogPage";
import ExplorerResetPanel from "../explorer/components/ExplorerResetPanel";
import ExplorerTrashPanel from "../explorer/components/ExplorerTrashPanel";
import { getResetModes } from "../explorer/helper/resetState";
import ImportRollbackPanel from "../imports/components/ImportRollbackPanel";
import ImportHistoryPage from "../imports/ImportHistoryPage";
import MasterSettingsPanel from "../masters/components/MasterSettingsPanel";

export default function ManagementPage({ path, user, onBack }) {
  const queryClient = useQueryClient();
  const permissions = user?.permissions || [];
  const allowed = {
    "/master-data": permissions.includes("masters.manage") || permissions.some((permission) => permission.startsWith("masters.reset.")),
    "/transaksi-terhapus": permissions.includes("transactions.restore"),
    "/rollback": permissions.includes("imports.rollback"),
    "/reset-transaksi": getResetModes(user).length > 0,
    "/riwayat-sesi": permissions.includes("sessions.view"),
    "/riwayat-upload": user?.accessType === "user" && permissions.includes("imports.upload_history.view"),
  }[path];

  return (
    <main className="management-page workspace-canvas">
      <div className="management-page-inner">
        <a className="management-page-back" href="/">← Kembali ke Kas Operasional DEE</a>
        {!allowed ? <p>Akun ini tidak memiliki izin untuk membuka halaman ini.</p> : (
          <>
            {path === "/master-data" && <MasterSettingsPanel page onClose={onBack} />}
            {path === "/transaksi-terhapus" && <ExplorerTrashPanel page onClose={onBack} />}
            {path === "/rollback" && <ImportRollbackPanel page onClose={onBack} />}
            {path === "/reset-transaksi" && (
              <ExplorerResetPanel page onClose={onBack} onReset={() => queryClient.invalidateQueries()} />
            )}
            {path === "/riwayat-sesi" && <SessionLogPage onClose={onBack} />}
            {path === "/riwayat-upload" && <ImportHistoryPage onClose={onBack} />}
          </>
        )}
      </div>
    </main>
  );
}
