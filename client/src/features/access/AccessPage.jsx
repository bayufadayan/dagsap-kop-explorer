import "./AccessPage.css";

import { ArrowLeft, Eye, EyeOff, Plus, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import api from "../../api/client";
import { useAuthStore } from "../../stores/useAuthStore";
import { getApiErrorMessage } from "../explorer/helper/explorerFormat";
import { exportAccounts, readAccounts } from "./accountTransfer";

const PERMISSION_LABELS = Object.fromEntries([
  ["explorer.view", "Lihat transaksi"],
  ["explorer.sandbox", "Preview Excel sementara"],
  ["explorer.export", "Ekspor data"],
  ["imports.create", "Import Excel"],
  ["imports.history.view", "Lihat riwayat import"],
  ["imports.upload_history.view", "Lihat riwayat upload"],
  ["imports.rollback", "Batalkan import"],
  ["imports.validation.override", "Lanjutkan import dengan pengecualian"],
  ["transactions.create", "Tambah transaksi"],
  ["transactions.edit", "Edit transaksi"],
  ["transactions.overwrite", "Timpa transaksi"],
  ["transactions.delete", "Hapus transaksi"],
  ["transactions.restore", "Pulihkan transaksi"],
  ["transactions.reset.period", "Reset transaksi per bulan"],
  ["transactions.reset.origin", "Reset transaksi per Asal KOP"],
  ["transactions.reset.all", "Reset seluruh transaksi"],
  ["masters.manage", "Kelola master data"],
  ["masters.reset.accounts", "Reset COA"],
  ["masters.reset.departments", "Reset Divisi"],
  ["masters.reset.pic-mappings", "Reset PIC Mapping"],
  ["masters.reset.depo-cabang", "Reset Departemen"],
  ["masters.reset.kop-origins", "Reset Asal KOP"],
  ["audit.view", "Lihat riwayat perubahan"],
  ["sessions.view", "Lihat riwayat sesi"],
  ["views.manage", "Kelola tampilan tersimpan"],
  ["shares.manage", "Kelola tautan berbagi"],
  ["users.permissions.manage", "Kelola akun dan akses"],
]);

export default function AccessPage({ onBack, onDirtyChange }) {
  const [accounts, setAccounts] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [origins, setOrigins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const clear = useAuthStore((state) => state.clear);
  const [form, setForm] = useState(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const permissionCodes = permissions.map(({ code }) => code);
  const selectedPermissionCount = permissionCodes.filter((code) =>
    form?.permissions.includes(code),
  ).length;
  const allPermissionsSelected =
    permissionCodes.length > 0 && selectedPermissionCount === permissionCodes.length;
  const somePermissionsSelected = selectedPermissionCount > 0 && !allPermissionsSelected;

  async function loadAccounts() {
    try {
      const [accountResponse, permissionResponse, originResponse] = await Promise.all([
        api.get("/users"),
        api.get("/permissions"),
        api.get("/users/origins/available"),
      ]);
      setAccounts(accountResponse.data.data);
      setPermissions(permissionResponse.data.data);
      setOrigins(originResponse.data.data);
      setLoadError("");
    } catch (err) {
      setLoadError(getApiErrorMessage(err, "Gagal memuat daftar akun dan izin."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([api.get("/users"), api.get("/permissions"), api.get("/users/origins/available")])
      .then(([accountResponse, permissionResponse, originResponse]) => {
        if (!active) return;
        setAccounts(accountResponse.data.data);
        setPermissions(permissionResponse.data.data);
        setOrigins(originResponse.data.data);
      })
      .catch((err) => {
        if (active) setLoadError(getApiErrorMessage(err, "Gagal memuat daftar akun dan izin."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function reloadAccounts() {
    setLoading(true);
    setLoadError("");
    return loadAccounts();
  }

  function updateForm(changes) {
    setForm((current) => ({ ...current, ...changes }));
    setDirty(true);
    onDirtyChange(true);
    setError("");
  }

  function closeForm() {
    if (busy) return;
    if (dirty && !window.confirm("Perubahan belum disimpan. Kembali ke daftar akun?")) return;
    setForm(null);
    setPassword("");
    setShowPassword(false);
    setDirty(false);
    onDirtyChange(false);
    setError("");
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const name = form.display_name.trim();
    const username = form.username.trim();
    if (!name || !username || (!form.id && !password)) {
      setError("Isi nama, username, dan kata sandi untuk akun baru.");
      return;
    }
    if (password && (password.length < 8 || new TextEncoder().encode(password).length > 72)) {
      setError("Kata sandi minimal 8 karakter dan maksimal 72 byte.");
      return;
    }
    if (Array.isArray(form.origin_scope) && !form.origin_scope.length) {
      setError("Pilih setidaknya satu Asal KOP atau pilih semua.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const payload = {
        display_name: name,
        username,
        permissions: form.permissions,
        origin_scope: form.origin_scope,
      };
      if (form.id)
        await api.put(`/users/${form.id}`, { ...payload, ...(password ? { password } : {}) });
      else await api.post("/users", { ...payload, password });
      setForm(null);
      setPassword("");
      setShowPassword(false);
      setDirty(false);
      onDirtyChange(false);
      if (form.id === user?.userId && password) {
        clear();
        return;
      }
      setNotice(form.id ? "Akun dan izin diperbarui." : "Akun berhasil dibuat.");
      await reloadAccounts();
      if (form.id === user?.userId) {
        try {
          const response = await api.get("/auth/me");
          setUser(response.data.data);
        } catch {
          /* Session is rechecked on the next request. */
        }
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal menyimpan akun."));
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(account) {
    if (
      busy ||
      (account.is_active &&
        !window.confirm(
          `Nonaktifkan akun ${account.display_name}? Pengguna akan kehilangan akses.`,
        ))
    )
      return;
    setBusy(true);
    setLoadError("");
    try {
      await api.patch(`/users/${account.id}/status`, { is_active: !account.is_active });
      setNotice(
        `Akun ${account.display_name} ${account.is_active ? "dinonaktifkan" : "diaktifkan"}.`,
      );
      await reloadAccounts();
    } catch (err) {
      setLoadError(getApiErrorMessage(err, "Gagal mengubah status akun."));
    } finally {
      setBusy(false);
    }
  }

  async function handleAccountImport(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;
    setBusy(true);
    setLoadError("");
    setNotice("");
    let created = 0;
    const failed = [];
    try {
      const parsed = await readAccounts(
        file,
        accounts.map((account) => account.username),
      );
      let skipped = parsed.skipped;
      for (const account of parsed.accounts) {
        try {
          await api.post("/users", account);
          created++;
        } catch (err) {
          if (err.response?.data?.error?.code === "USERNAME_TAKEN") skipped++;
          else
            failed.push(`${account.username}: ${getApiErrorMessage(err, "Gagal membuat akun.")}`);
        }
      }
      setNotice(
        `${created} akun dibuat, ${skipped} akun dilewati${failed.length ? `, ${failed.length} gagal` : ""}.`,
      );
      if (failed.length) setLoadError(failed.join("; "));
      await loadAccounts();
      if (failed.length) setLoadError(failed.join("; "));
    } catch (err) {
      setLoadError(err.message || "Gagal membaca file akun.");
    } finally {
      setBusy(false);
    }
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
            <div className="access-heading-actions">
              <button
                type="button"
                className="btn btn-outline-success"
                disabled={loading || busy || Boolean(loadError)}
                onClick={() =>
                  exportAccounts(accounts).catch(() => setLoadError("Gagal mengekspor akun."))
                }
              >
                Export akun
              </button>
              <label className="btn btn-outline-success access-import-label">
                Import akun
                <input
                  type="file"
                  accept=".xlsx"
                  disabled={loading || busy || Boolean(loadError)}
                  onChange={handleAccountImport}
                />
              </label>
              <button
                type="button"
                className="btn btn-success"
                disabled={loading || busy || Boolean(loadError)}
                onClick={() => {
                  setNotice("");
                  setForm({
                    display_name: "",
                    username: "",
                    permissions: [],
                    origin_scope: user?.originScope === null ? null : [],
                  });
                }}
              >
                <Plus size={17} /> Tambah akun
              </button>
            </div>
          )}
        </div>
        {loadError && (
          <div className="alert alert-danger" role="alert">
            {loadError}{" "}
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={reloadAccounts}
            >
              Coba lagi
            </button>
          </div>
        )}
        {notice && (
          <p className="access-notice" role="status">
            {notice}
          </p>
        )}
        {!form ? (
          <section className="access-surface" aria-label="Daftar akun">
            <div className="access-section-heading">
              <div>
                <h2>Daftar akun</h2>
                <p>{loading ? "Memuat akun..." : `${accounts.length} akun`}</p>
              </div>
            </div>
            {loading ? (
              <p className="access-empty" role="status">
                Memuat daftar akun...
              </p>
            ) : accounts.length ? (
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
                          <strong>{account.display_name}</strong>
                        </td>
                        <td>{account.username}</td>
                        <td>
                          <span
                            className={account.is_active ? "access-status active" : "access-status"}
                          >
                            {account.is_active ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td>{account.permissions.length} izin</td>
                        <td>
                          <div className="access-actions">
                            <button
                              type="button"
                              className="btn btn-outline-success btn-sm"
                              disabled={busy}
                              onClick={() => {
                                setNotice("");
                                setForm({
                                  ...account,
                                  permissions: [...account.permissions],
                                  origin_scope: account.origin_scope
                                    ? [...account.origin_scope]
                                    : null,
                                });
                              }}
                            >
                              Atur akses
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm"
                              disabled={busy || (account.id === user?.userId && account.is_active)}
                              title={
                                account.id === user?.userId && account.is_active
                                  ? "Akun sendiri tidak dapat dinonaktifkan"
                                  : undefined
                              }
                              onClick={() => changeStatus(account)}
                            >
                              {account.is_active ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : loadError ? null : (
              <p className="access-empty">Belum ada akun. Tekan Tambah akun untuk membuatnya.</p>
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
                    value={form.display_name}
                    maxLength={150}
                    disabled={busy}
                    onChange={(event) => updateForm({ display_name: event.target.value })}
                    required
                  />
                </label>
                <label>
                  Username
                  <input
                    className="form-control"
                    value={form.username}
                    maxLength={80}
                    autoComplete="off"
                    disabled={busy}
                    onChange={(event) => updateForm({ username: event.target.value })}
                    required
                  />
                </label>
                <div className="access-password-field">
                  <label htmlFor="access-password">
                    {form.id ? "Kata sandi baru" : "Kata sandi"}
                  </label>
                  <div className="access-password-input">
                    <input
                      id="access-password"
                      className="form-control"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      autoComplete="new-password"
                      disabled={busy}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setDirty(true);
                        onDirtyChange(true);
                      }}
                      required={!form.id}
                    />
                    <button
                      type="button"
                      disabled={busy}
                      aria-controls="access-password"
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                      onClick={() => setShowPassword((visible) => !visible)}
                    >
                      {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                  <small>
                    {form.id
                      ? "Kosongkan jika tidak ingin mengganti kata sandi. Semua sesi akun akan keluar jika kata sandi diganti."
                      : "Minimal 8 karakter, maksimal 72 byte."}
                  </small>
                </div>
              </div>
            </section>
            <fieldset>
              <legend>Cakupan Asal KOP</legend>
              <p>
                Pilih data Asal KOP yang dapat diakses akun ini. Data tanpa Asal KOP hanya tersedia
                bagi akun dengan akses semua.
              </p>
              <div className="access-permissions">
                <label>
                  <input
                    type="checkbox"
                    disabled={busy || user?.originScope !== null}
                    checked={form.origin_scope === null}
                    onChange={(event) =>
                      updateForm({ origin_scope: event.target.checked ? null : [] })
                    }
                  />
                  <span>Semua Asal KOP</span>
                </label>
                {[
                  ...new Map(
                    [...origins, ...(form.origin_scope || [])].map((name) => [
                      name.trim().toLocaleLowerCase("id-ID"),
                      name,
                    ]),
                  ).values(),
                ].map((origin) => (
                  <label key={origin}>
                    <input
                      type="checkbox"
                      disabled={
                        busy ||
                        form.origin_scope === null ||
                        (user?.originScope !== null &&
                          !user?.originScope?.some(
                            (name) =>
                              name.trim().toLocaleLowerCase("id-ID") ===
                              origin.trim().toLocaleLowerCase("id-ID"),
                          ))
                      }
                      checked={form.origin_scope === null || form.origin_scope.includes(origin)}
                      onChange={(event) =>
                        updateForm({
                          origin_scope: event.target.checked
                            ? [...form.origin_scope, origin]
                            : form.origin_scope.filter((item) => item !== origin),
                        })
                      }
                    />
                    <span>{origin}</span>
                  </label>
                ))}
              </div>
              <p className="text-secondary small">
                Pilihan baru ditambahkan melalui Master Data → Asal KOP. Cakupan yang sudah
                tersimpan tetap ditampilkan.
              </p>
            </fieldset>
            <fieldset>
              <legend>Hak akses</legend>
              <p>Pilih tindakan yang boleh dilakukan akun ini.</p>
              <label className="access-permission-select-all">
                <input
                  type="checkbox"
                  checked={allPermissionsSelected}
                  disabled={busy || permissions.length === 0}
                  ref={(input) => {
                    if (input) input.indeterminate = somePermissionsSelected;
                  }}
                  onChange={(event) =>
                    updateForm({
                      permissions: event.target.checked
                        ? permissionCodes
                        : form.id === user?.userId
                          ? form.permissions.filter((code) => code === "users.permissions.manage")
                          : [],
                    })
                  }
                />
                <span>Pilih semua</span>
              </label>
              <div className="access-permissions">
                {permissions.map(({ code, name }) => (
                  <label key={code}>
                    <input
                      type="checkbox"
                      disabled={
                        busy || (form.id === user?.userId && code === "users.permissions.manage")
                      }
                      title={
                        form.id === user?.userId && code === "users.permissions.manage"
                          ? "Izin kelola akses sendiri tidak dapat dicabut"
                          : undefined
                      }
                      checked={form.permissions.includes(code)}
                      onChange={(event) =>
                        updateForm({
                          permissions: event.target.checked
                            ? [...form.permissions, code]
                            : form.permissions.filter((value) => value !== code),
                        })
                      }
                    />
                    <span>{PERMISSION_LABELS[code] || name}</span>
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
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={closeForm}
                  disabled={busy}
                >
                  Batal
                </button>
                <button type="submit" className="btn btn-success" disabled={busy}>
                  {busy ? "Menyimpan..." : "Simpan akun"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
