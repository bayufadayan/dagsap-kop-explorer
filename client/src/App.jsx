import { useEffect } from "react";

import api from "./api/client";
import { prepareCsrf } from "./api/client";
import LoginPage from "./features/auth/LoginPage";
import ExplorerHome from "./features/home/ExplorerHome";
import { useAuthStore } from "./stores/useAuthStore";

export default function App() {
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
      <div className="d-flex align-items-center justify-content-center min-vh-100 text-secondary">
        Menyiapkan KOP Explorer...
      </div>
    );
  return user ? <ExplorerHome /> : <LoginPage />;
}
