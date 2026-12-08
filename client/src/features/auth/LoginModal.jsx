import "./LoginModal.css";

import { Eye, EyeOff, LockKeyhole, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import api, { prepareCsrf } from "../../api/client";
import { useAuthStore } from "../../stores/useAuthStore";

export default function LoginModal({ onClose, onSuccess }) {
  const dialogRef = useRef(null);
  const mountedRef = useRef(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const setUser = useAuthStore((state) => state.setUser);

  useEffect(() => {
    mountedRef.current = true;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialogRef.current.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      mountedRef.current = false;
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await prepareCsrf();
      await api.post("/auth/login", { username, password });
      const response = await api.get("/auth/me");
      if (mountedRef.current) onSuccess();
      setUser(response.data.data);
    } catch (err) {
      if (mountedRef.current)
        setError(
          err.response?.data?.error?.message || "Tidak dapat masuk. Periksa koneksi backend.",
        );
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="login-modal"
      aria-labelledby="login-heading"
      onCancel={(event) => {
        event.preventDefault();
        if (!loading) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <div className="login-modal-content">
        <header>
          <div>
            <h2 id="login-heading">Masuk ke ruang kerja</h2>
            <p>Gunakan akun Kas Operasional DEE untuk mengelola data tersimpan.</p>
          </div>
          <button type="button" onClick={onClose} disabled={loading} aria-label="Tutup login">
            <X size={20} />
          </button>
        </header>
        <form onSubmit={handleSubmit}>
          <label htmlFor="login-username">Username</label>
          <input
            id="login-username"
            className="form-control"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
            autoFocus
          />
          <label htmlFor="login-password">Password</label>
          <div className="login-password-field">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              className="form-control"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-controls="login-password"
              aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          {error && (
            <div className="alert alert-danger small" role="alert">
              {error}
            </div>
          )}
          <button type="submit" disabled={loading} className="btn btn-kop">
            {loading ? "Memeriksa akun..." : "Masuk ke Kas Operasional DEE"}
          </button>
        </form>
        <p className="login-modal-note">
          <LockKeyhole size={15} /> Data sementara tetap ada. Login tidak otomatis menyimpannya.
        </p>
      </div>
    </dialog>
  );
}
