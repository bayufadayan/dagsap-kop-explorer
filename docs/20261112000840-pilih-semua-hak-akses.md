# Pilih semua hak akses

## Perubahan

Menambahkan checkbox **Pilih semua** di bagian Hak akses pada form akun. Checkbox memilih atau melepas semua izin yang tersedia, dan menampilkan keadaan parsial saat sebagian izin sudah dipilih. Saat mengedit akun sendiri, izin `users.permissions.manage` yang terkunci tetap dipertahankan.

## Lokasi

- `client/src/features/access/AccessPage.jsx`: state terpilih dan checkbox pilih semua.
- `client/src/features/access/AccessPage.css`: jarak dan perataan checkbox mengikuti gaya input yang sudah ada.

Untuk integrasi manual, letakkan checkbox setelah teks “Pilih tindakan yang boleh dilakukan akun ini.” dan sebelum daftar `.access-permissions`. Tambahkan aturan `.access-permission-select-all` dari file CSS ke dekat aturan checkbox hak akses.

Fallback state di dalam `AccessPage`:

```jsx
const permissionCodes = permissions.map(({ code }) => code);
const selectedPermissionCount = permissionCodes.filter((code) =>
  form?.permissions.includes(code),
).length;
const allPermissionsSelected =
  permissionCodes.length > 0 && selectedPermissionCount === permissionCodes.length;
const somePermissionsSelected = selectedPermissionCount > 0 && !allPermissionsSelected;
```

Fallback JSX parent section:

```jsx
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
```

## Verifikasi

Build frontend berhasil dengan `npm run build --workspace=client -- --configLoader runner`. Vite tetap menampilkan peringatan ukuran beberapa bundle yang sudah ada. Automated tests tidak dijalankan sesuai arahan.
