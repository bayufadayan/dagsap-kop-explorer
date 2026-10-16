import "./LoginPage.css";

import { ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";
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
      <section className="login-intro">
        <div className="brand-symbol">K</div>
        <div className="login-wordmark">
          KOP <span>Explorer</span>
        </div>
        <p>Data kas yang lebih mudah ditelusuri, diperiksa, dan dipahami.</p>
        <div className="login-intro-note">
          <ShieldCheck size={17} /> Pengelolaan data dengan permission dan riwayat perubahan
        </div>
      </section>
      <section className="login-panel">
        <div className="login-panel-inner">
          <div className="small text-uppercase fw-semibold login-eyebrow">Akses Pengelola</div>
          <h1>Selamat datang</h1>
          <p className="text-secondary mb-4">Masuk menggunakan akun pengelola KOP Explorer.</p>
          <form onSubmit={handleSubmit}>
            <label htmlFor="username" className="form-label">
              Username
            </label>
            <input
              id="username"
              className="form-control mb-3"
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
              className="form-control mb-3"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            {error && (
              <div className="alert alert-danger py-2 small" role="alert">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="btn btn-kop w-100 d-flex align-items-center justify-content-center gap-2"
            >
              {loading ? "Memproses..." : "Masuk ke Explorer"}
              <ArrowRight size={17} />
            </button>
          </form>
          <p className="login-security">
            <LockKeyhole size={13} /> KOP Explorer · Private Workspace
          </p>
        </div>
      </section>
    </main>
  );
}
