# Riwayat Sesi Log Explorer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tambahkan pencarian dan filter server-side pada Riwayat Sesi, dengan tampilan log yang rapat dan tetap light.

**Architecture:** Pertahankan endpoint dan tabel audit yang ada. Validasi pencarian akun, jenis event, rentang waktu, dan pagination di route; filter dataset sebelum hitung total dan pagination di service. Halaman React memakai kontrol pencarian/filter yang memperbarui query React Query dan daftar log.

**Tech Stack:** Express, Zod, Sequelize, React, React Query, Bootstrap, CSS proyek.

**Spec:** `docs/superpowers/specs/2026-12-07-riwayat-sesi-log-explorer-design.md`

## Global Constraints

- Pertahankan permission `sessions.view` dan akses seluruh event akun login yang sudah berizin.
- Pertahankan default riwayat tanpa filter dan pagination maksimum 100 event.
- Gunakan rentang kalender `Hari ini`, `7 hari`, dan `30 hari` dalam zona waktu `Asia/Jakarta`.
- Pertahankan palet light, Manrope, permukaan putih/sage, dan aksen hijau dari `DESIGN.md`.
- Jangan menambah dependency, tabel, migration, ekspor, atau streaming real-time.
- Jangan menambah atau menjalankan test otomatis sesuai instruksi yang berlaku; jalankan lint, syntax check, build, dan pemeriksaan diff.

## Review Focus

- Query kosong atau whitespace kembali ke semua akun tanpa mengubah jumlah hasil.
- Search, event, dan range yang digabung menghitung pagination hanya dari hasil yang cocok.
- `Hari ini`, `7 hari`, dan `30 hari` memakai batas tanggal Jakarta walau server menggunakan UTC.
- Filter baru di halaman pertama; ganti halaman mempertahankan seluruh filter aktif.
- Hasil kosong akibat filter dibedakan dari tabel yang memang belum memiliki riwayat.
- Karakter `%`, `_`, dan `\` pada pencarian akun dicari secara literal, bukan sebagai wildcard SQL.

---

### Task 1: Tambahkan filter server-side

**Files:**
- Modify: `server/src/features/auth/auth.routes.js`
- Modify: `server/src/features/auth/sessionEvents.service.js`

**Interface:**
- `GET /auth/session-events?page=1&limit=50&search=&event=all&range=all`
- `listSessionEvents({ page, limit, search, event, range })` mengembalikan `rows` dan pagination sesuai filter.
- Nilai `event`: `all`, `auth.login`, `auth.lock`, `auth.logout`.
- Nilai `range`: `all`, `today`, `7d`, `30d`.

- [x] Validasi parameter query dengan Zod: `search` trim/max 150, enum event/range, serta pagination yang sudah ada.
- [x] Bentuk `where` dengan event type, pencarian `actor_label_snapshot`, dan batas tanggal kalender Jakarta; gunakan kondisi filter sebelum `findAndCountAll` menghitung total dan menerapkan offset.
- [x] Periksa secara statis permission route tetap terpasang, parameter invalid ditolak, serta kombinasi filter/range memakai batas waktu UTC yang benar.
- [x] Jalankan `npm run lint` dan `npm run check` dari `server/`.

### Task 2: Buat tampilan log explorer light

**Files:**
- Modify: `client/src/features/access/sessionLogApi.js`
- Modify: `client/src/features/access/SessionLogPage.jsx`
- Create: `client/src/features/access/SessionLogPage.css`

**Interface:**
- `getSessionEvents({ page, limit, search, event, range })` meneruskan semua filter ke endpoint sesi.
- Query React Query memakai pagination dan filter aktif sebagai `queryKey`.

- [x] Tambahkan search nama akun, pilihan aktivitas, pilihan rentang waktu, dan tombol reset; pencarian diterapkan saat formulir dikirim.
- [x] Reset halaman ke 1 setiap filter berubah; lanjutkan pagination pada filter yang aktif.
- [x] Tampilkan daftar ringkas dengan waktu, penanda aktivitas, dan akun; jaga palet light, akses keyboard, dan tata letak responsif.
- [x] Bedakan empty state tanpa data dan hasil filter kosong.
- [x] Jalankan `npm run lint` dan `npm run build -- --configLoader native` dari `client/`, lalu `git diff --check`.
