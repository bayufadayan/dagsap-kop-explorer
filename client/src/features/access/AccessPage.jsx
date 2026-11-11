import "./AccessPage.css";

import { ArrowLeft, Plus, ShieldCheck } from "lucide-react";
import { useState } from "react";

const STORAGE_KEY = "kop-access-preview";
const PERMISSIONS = [
  ["explorer.view", "Lihat transaksi"],
  ["explorer.sandbox", "Preview Excel sementara"],
  ["explorer.export", "Ekspor data"],
  ["imports.create", "Import Excel"],
  ["imports.history.view", "Lihat riwayat import"],
  ["imports.rollback", "Batalkan import"],
  ["imports.validation.override", "Lanjutkan import dengan pengecualian"],
  ["transactions.create", "Tambah transaksi"],
  ["transactions.edit", "Edit transaksi"],
  ["transactions.overwrite", "Timpa transaksi"],
  ["transactions.delete", "Hapus transaksi"],
  ["transactions.restore", "Pulihkan transaksi"],
  ["masters.manage", "Kelola master data"],
  ["audit.view", "Lihat riwayat perubahan"],
  ["views.manage", "Kelola tampilan tersimpan"],
  ["shares.manage", "Kelola tautan berbagi"],
  ["users.permissions.manage", "Kelola akun dan akses"],
];

export default function AccessPage({ onBack, onDirtyChange }) {
  const [accounts, setAccounts] = useState(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
      if (Array.isArray(stored)) return stored;
    } catch {
      // Storage may be unavailable in private browsing.
    }
    return [
      {
        id: "contoh",
        name: "Nadia",
        username: "nadia",
        active: true,
        permissions: ["explorer.view"],
      },
    ];
  });
  const [form, setForm] = useState(null);
  const [password, setPassword] = useState("");
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function updateAccounts(next) {
    setAccounts(next);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return true;
    } catch {
      setNotice("Data contoh hanya tersimpan selama halaman ini terbuka.");
      return false;
    }
  }

  function updateForm(changes) {
    setForm((current) => ({ ...current, ...changes }));
    setDirty(true);
    onDirtyChange(true);
    setError("");
  }

  function closeForm() {
    if (dirty && !window.confirm("Perubahan belum disimpan. Kembali ke daftar akun?")) return;
    setForm(null);
    setPassword("");
    setDirty(false);
    onDirtyChange(false);
    setError("");
  }

  function save(event) {
    event.preventDefault();
    const name = form.name.trim();
    const username = form.username.trim();
    if (!name || !username || (!form.id && !password)) {
      setError("Isi nama, username, dan kata sandi untuk akun baru.");
      return;
    }
    if (
      accounts.some(
        (account) =>
          account.id !== form.id && account.username.toLowerCase() === username.toLowerCase(),
      )
    ) {
      setError("Username sudah digunakan pada data contoh.");
      return;
    }
    const next = form.id
      ? accounts.map((account) => (account.id === form.id ? { ...form, name, username } : account))
      : [...accounts, { ...form, id: crypto.randomUUID(), name, username }];
    const persisted = updateAccounts(next);
    if (persisted) setNotice("Data contoh disimpan di tab ini.");
    setForm(null);
    setPassword("");
    setDirty(false);
    onDirtyChange(false);
    setError("");
  }

  return (
    <main className="access-page">
      <div className="access-page-content">
        <button type="button" className="access-back" onClick={form ? closeForm : onBack}>
          <ArrowLeft size={17} /> {form ? "Kembali ke daftar akun" : "Kembali ke transaksi"}
        </button>
        <div className="access-heading">
          <div>
            <span className="access-eyebrow">
              <ShieldCheck size={16} /> Pengaturan aplikasi
            </span>
            <h1>
              {form ? (form.id ? "Atur akun dan akses" : "Tambah akun") : "Kelola akun dan akses"}
            </h1>
            <p>
              {form
                ? "Isi informasi akun dan pilih akses yang diperlukan."
                : "Atur akun dan hak akses pengguna dalam satu tempat."}
            </p>
          </div>
          {!form && (
            <button
              type="button"
              className="btn btn-success"
              onClick={() => {
                setNotice("");
                setForm({ name: "", username: "", active: true, permissions: [] });
              }}
            >
              <Plus size={17} /> Tambah akun
            </button>
          )}
        </div>
        <div className="access-preview-note">
          <strong>Pratinjau frontend</strong>
          <span>
            Semua akun di halaman ini adalah data contoh pada tab ini. Akun belum dapat digunakan
            untuk login.
          </span>
        </div>
        {notice && (
          <p className="access-notice" role="status">
            {notice}
          </p>
        )}
        {!form ? (
          <section className="access-surface" aria-label="Daftar akun contoh">
            <div className="access-section-heading">
              <div>
                <h2>Daftar akun</h2>
                <p>{accounts.length} akun contoh</p>
              </div>
            </div>
            {accounts.length ? (
              <div className="access-table-wrap">
                <table className="access-table">
                  <thead>
                    <tr>
                      <th>Nama</th>
                      <th>Username</th>
                      <th>Status</th>
                      <th>Akses</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((account) => (
                      <tr key={account.id}>
                        <td>
                          <strong>{account.name}</strong>
                        </td>
                        <td>{account.username}</td>
                        <td>
                          <span
                            className={account.active ? "access-status active" : "access-status"}
                          >
                            {account.active ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td>{account.permissions.length} izin</td>
                        <td>
                          <div className="access-actions">
                            <button
                              type="button"
                              className="btn btn-outline-success btn-sm"
                              onClick={() => {
                                setNotice("");
                                setForm({ ...account, permissions: [...account.permissions] });
                              }}
                            >
                              Atur akses
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm"
                              onClick={() => {
                                if (
                                  !account.active ||
                                  window.confirm(`Nonaktifkan akun contoh ${account.name}?`)
                                ) {
                                  const persisted = updateAccounts(
                                    accounts.map((item) =>
                                      item.id === account.id
                                        ? { ...item, active: !item.active }
                                        : item,
                                    ),
                                  );
                                  if (persisted)
                                    setNotice(
                                      `Akun contoh ${account.name} ${account.active ? "dinonaktifkan" : "diaktifkan"}.`,
                                    );
                                }
                              }}
                            >
                              {account.active ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="access-empty">
                Belum ada akun contoh. Tekan Tambah akun untuk mencoba.
              </p>
            )}
          </section>
        ) : (
          <form className="access-surface access-form" onSubmit={save}>
            <section>
              <h2>Informasi akun</h2>
              <div className="access-fields">
                <label>
                  Nama
                  <input
                    className="form-control"
                    value={form.name}
                    maxLength={150}
                    onChange={(event) => updateForm({ name: event.target.value })}
                    required
                  />
                </label>
                <label>
                  Username
                  <input
                    className="form-control"
                    value={form.username}
                    maxLength={100}
                    autoComplete="off"
                    onChange={(event) => updateForm({ username: event.target.value })}
                    required
                  />
                </label>
                {!form.id && (
                  <label>
                    Kata sandi
                    <input
                      className="form-control"
                      type="password"
                      value={password}
                      autoComplete="new-password"
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setDirty(true);
                        onDirtyChange(true);
                      }}
                      required
                    />
                    <small>Kata sandi hanya untuk mencoba formulir dan tidak disimpan.</small>
                  </label>
                )}
              </div>
            </section>
            <fieldset>
              <legend>Hak akses</legend>
              <p>Pilih tindakan yang boleh dilakukan akun ini.</p>
              <div className="access-permissions">
                {PERMISSIONS.map(([code, label]) => (
                  <label key={code}>
                    <input
                      type="checkbox"
                      checked={form.permissions.includes(code)}
                      onChange={(event) =>
                        updateForm({
                          permissions: event.target.checked
                            ? [...form.permissions, code]
                            : form.permissions.filter((value) => value !== code),
                        })
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {error && (
              <p className="access-error" role="alert">
                {error}
              </p>
            )}
            <div className="access-form-footer">
              <span>{dirty ? "Perubahan belum disimpan" : "Pilih akses yang dibutuhkan"}</span>
              <div>
                <button type="button" className="btn btn-outline-secondary" onClick={closeForm}>
                  Batal
                </button>
                <button type="submit" className="btn btn-success">
                  Simpan akun contoh
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
