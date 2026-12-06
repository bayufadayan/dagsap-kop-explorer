import { useEffect, useRef, useState } from "react";

import api from "./api/client";
import { prepareCsrf } from "./api/client";
import AccessPage from "./features/access/AccessPage";
import ExplorerHome from "./features/home/ExplorerHome";
import ManagementPage from "./features/home/ManagementPage";
import PublicExplorer from "./features/sandbox/components/PublicExplorer";
import { useAuthStore } from "./stores/useAuthStore";

export default function App() {
  const [temporaryData, setTemporaryData] = useState(null);
  const [workspaceOpen, setWorkspaceOpen] = useState(true);
  const [guestReminderDismissed, setGuestReminderDismissed] = useState(false);
  const [path, setPath] = useState(window.location.pathname);
  const accessDirty = useRef(false);
  const user = useAuthStore((state) => state.user);
  const ready = useAuthStore((state) => state.ready);
  const setUser = useAuthStore((state) => state.setUser);
  const clear = useAuthStore((state) => state.clear);

  useEffect(() => {
    function onPopState() {
      if (accessDirty.current && !window.confirm("Perubahan belum disimpan. Tinggalkan halaman?")) {
        window.history.pushState(null, "", "/kelola-akses");
        return;
      }
      accessDirty.current = false;
      setPath(window.location.pathname);
    }
    function onBeforeUnload(event) {
      if (!accessDirty.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("popstate", onPopState);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, []);

  function navigate(nextPath) {
    if (accessDirty.current && !window.confirm("Perubahan belum disimpan. Tinggalkan halaman?"))
      return;
    accessDirty.current = false;
    window.history.pushState(null, "", nextPath);
    setPath(nextPath);
  }

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        await prepareCsrf();
        const fragment = new URLSearchParams(window.location.hash.slice(1));
        const secret = fragment.get("token");
        if (secret) {
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
          await api.post("/access/redeem", { token: secret });
        }
        const response = await api.get("/auth/me");
        if (active) setUser(response.data.data);
      } catch {
        if (active) clear();
      }
    }
    initialize();
    return () => {
      active = false;
    };
  }, [clear, setUser]);

  if (!ready)
    return (
      <main className="kop-app-loading" aria-live="polite" aria-busy="true">
        <div className="kop-app-loading-mark" aria-hidden="true">
          K
        </div>
        <p>Menyiapkan ruang kerja Kas Operasional DEE</p>
      </main>
    );
  if (user && workspaceOpen && path === "/kelola-akses") {
    if (user.accessType !== "user" || !user.permissions?.includes("users.permissions.manage")) {
      return (
        <main className="container py-5">
          <p>Akun ini tidak memiliki izin mengelola akses.</p>
          <button type="button" className="btn btn-outline-success" onClick={() => navigate("/")}>
            Kembali
          </button>
        </main>
      );
    }
    return (
      <AccessPage
        onBack={() => navigate("/")}
        onDirtyChange={(value) => {
          accessDirty.current = value;
        }}
      />
    );
  }
  if (user && workspaceOpen && ["/master-data", "/transaksi-terhapus", "/rollback", "/reset-transaksi"].includes(path)) {
    return <ManagementPage path={path} user={user} onBack={() => navigate("/")} />;
  }
  if (user && workspaceOpen && (path === "/mode-sementara" || path === "/data-sementara")) {
    if (!user.permissions?.includes("explorer.sandbox")) {
      return <main className="container py-5"><p>Akun ini tidak memiliki izin untuk membuka halaman ini.</p><a href="/">Kembali</a></main>;
    }
    return <PublicExplorer data={temporaryData} onDataChange={setTemporaryData} user={user} onWorkspace={() => navigate("/")} onAuthenticated={() => {}} showReminder={false} onDismissReminder={() => {}} />;
  }
  return user && workspaceOpen ? (
    <ExplorerHome
      onTemporary={() => setWorkspaceOpen(false)}
      onAccess={() => navigate("/kelola-akses")}
    />
  ) : (
    <PublicExplorer
      data={temporaryData}
      onDataChange={setTemporaryData}
      user={user}
      onWorkspace={() => setWorkspaceOpen(true)}
      onAuthenticated={() => setWorkspaceOpen(!temporaryData)}
      showReminder={!user && !guestReminderDismissed}
      onDismissReminder={() => setGuestReminderDismissed(true)}
    />
  );
}
