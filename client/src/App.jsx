import { useEffect, useState } from "react";

import api from "./api/client";
import { prepareCsrf } from "./api/client";
import ExplorerHome from "./features/home/ExplorerHome";
import PublicExplorer from "./features/sandbox/components/PublicExplorer";
import { useAuthStore } from "./stores/useAuthStore";

export default function App() {
  const [temporaryData, setTemporaryData] = useState(null);
  const [workspaceOpen, setWorkspaceOpen] = useState(true);
  const [guestReminderDismissed, setGuestReminderDismissed] = useState(false);
  const user = useAuthStore((state) => state.user);
  const ready = useAuthStore((state) => state.ready);
  const setUser = useAuthStore((state) => state.setUser);
  const clear = useAuthStore((state) => state.clear);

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
        <p>Menyiapkan ruang kerja KOP Explorer</p>
      </main>
    );
  return user && workspaceOpen ? (
    <ExplorerHome onTemporary={() => setWorkspaceOpen(false)} />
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
