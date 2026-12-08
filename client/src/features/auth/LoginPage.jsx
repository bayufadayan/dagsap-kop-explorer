import "./LoginPage.css";

import { LockKeyhole } from "lucide-react";
import { useState } from "react";

import api, { prepareCsrf } from "../../api/client";
import { useAuthStore } from "../../stores/useAuthStore";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const setUser = useAuthStore((state) => state.setUser);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await prepareCsrf();
      await api.post("/auth/login", { username, password });
      const response = await api.get("/auth/me");
      setUser(response.data.data);
    } catch (err) {
      setError(err.response?.data?.error?.message || "Tidak dapat masuk. Periksa koneksi backend.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <header className="login-brandbar">
        <div className="login-brand-lockup">
          <div className="brand-symbol" aria-hidden="true">
            K
          </div>
          <span>Kas Operasional DEE</span>
        </div>
        <span className="login-workspace-label">Workspace internal</span>
      </header>
      <div className="login-layout">
        <section className="login-intro" aria-labelledby="login-product-name">
          <h1 className="login-wordmark" id="login-product-name">
            Kas Operasional <span>DEE</span>
          </h1>
          <p>
            Telusuri laporan kas, periksa transaksi, dan validasi file Excel dalam satu ruang kerja.
          </p>
          <div className="login-intro-note">
            <span aria-hidden="true" />
            Akses mengikuti permission dan riwayat perubahan tersimpan.
          </div>
        </section>
        <section className="login-panel" aria-labelledby="login-heading">
          <div className="login-panel-inner">
            <div className="login-panel-index">Akses pengelola</div>
            <h2 id="login-heading">Masuk ke ruang kerja</h2>
            <p>Gunakan akun Kas Operasional DEE yang sudah diberikan kepada kamu.</p>
            <form onSubmit={handleSubmit}>
              <label htmlFor="username" className="form-label">
                Username
              </label>
              <input
                id="username"
                className="form-control"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
              />
              <label htmlFor="password" className="form-label">
                Password
              </label>
              <input
                id="password"
                className="form-control"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              {error && (
                <div className="login-error" role="alert">
                  {error}
                </div>
              )}
              <button type="submit" disabled={loading} className="btn btn-kop login-submit">
                {loading ? "Memeriksa akun..." : "Masuk ke Kas Operasional DEE"}
              </button>
            </form>
            <p className="login-security">
              <LockKeyhole size={14} /> Private workspace
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
