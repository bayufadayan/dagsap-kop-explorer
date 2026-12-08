# Riwayat Sesi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tampilkan riwayat login berhasil, lock, dan logout manual akun untuk pengguna berizin.

**Architecture:** Catat event di `access_audit_logs`, manfaatkan `access_sessions.last_activity_at` untuk mencegah event lock ganda per siklus idle, lalu tampilkan daftar berhalaman melalui halaman Pengelolaan. Permission `sessions.view` hanya berlaku untuk akun login.

**Tech Stack:** Express, Sequelize, MySQL, Zod, React, Bootstrap, lucide-react.

**Spec:** `docs/superpowers/specs/2026-12-07-riwayat-sesi-design.md`

## Global Constraints

- Catat hanya login berhasil, lock, dan logout manual; jangan simpan aktivitas normal atau percobaan login gagal.
- Satu siklus lock hanya boleh menghasilkan satu event meski beberapa tab memeriksa sesi yang sama.
- Jangan catat sesi tautan share atau mode sementara.
- Lindungi API dan menu dengan `sessions.view`; permission tidak boleh diberikan ke tautan share.
- Pakai tabel audit yang ada; tidak perlu tabel baru atau migrasi skema.
- Riwayat mulai sejak fitur dirilis; lock lama tidak dapat direkonstruksi.

## Review Focus

- Login gagal tidak membuat event `auth.login` — verifikasi pada Task 1.
- Beberapa tab mendeteksi satu lock hanya membuat satu event — verifikasi pada Task 1.
- Setelah unlock lalu idle lagi, siklus lock baru membuat event baru — verifikasi pada Task 1.
- Logout manual tercatat sebagai `auth.logout`; pencabutan admin tidak salah dilabeli logout — verifikasi pada Task 1.
- Tautan share, mode sementara, dan akun tanpa `sessions.view` tidak dapat melihat log — verifikasi pada Task 1 dan Task 2.

---

### Task 1: Catat dan sajikan event sesi di backend

**Files:**
- Create: `server/src/features/auth/sessionEvents.service.js`
- Modify: `server/src/features/auth/auth.routes.js`
- Modify: `server/src/features/auth/idleLock.service.js`
- Modify: `server/src/features/access/session.service.js`
- Modify: `server/src/shared/permissions.js`

**Interfaces:**
- `recordSessionEvent({ eventType, sessionId, userId, actorLabel }, transaction)` menulis satu event audit dengan target akun dan ID sesi.
- `recordLockEventOnce(session, actor, transaction)` menulis `auth.lock` hanya jika belum ada event lock setelah aktivitas terakhir sesi.
- `listSessionEvents({ page, limit })` mengembalikan `rows` dan `{ page, limit, total, total_pages }`, hanya untuk `auth.login`, `auth.lock`, dan `auth.logout`.
- `GET /auth/session-events?page=1&limit=50` memerlukan `authenticate`, `requireLoginAccount`, dan `authorize('sessions.view')`.

- [x] Tambahkan permission `sessions.view` dengan `can_assign_to_share: false`; pertahankan pengelolaan permission akun melalui alur yang sudah ada.
- [x] Buat helper pencatatan dan query event dengan urutan `created_at DESC`, pagination default 50 dan maksimum 100.
- [x] Catat login berhasil bersama pembuatan sesi dalam satu transaksi sebelum cookie dikirim; jangan catat login gagal atau sesi share.
- [x] Catat event lock di pemeriksaan status idle dalam transaksi dengan row lock; gunakan `last_activity_at` sebagai batas siklus agar tab bersamaan tidak membuat event ganda.
- [x] Catat logout manual bersama pencabutan sesi dalam satu transaksi; jangan labeli pencabutan administratif atau logout share sebagai logout pengguna.
- [x] Periksa secara statis otorisasi endpoint, filter event, transaksi logout, dan deduplikasi per siklus lock sesuai spesifikasi.
- [x] Jalankan `npm run db:seed` dari `server/`, lalu `npm run lint` dan `npm run check` dari `server/`.

### Task 2: Tampilkan Riwayat Sesi di Pengelolaan

**Files:**
- Create: `client/src/features/access/SessionLogPage.jsx`
- Create: `client/src/features/access/sessionLogApi.js`
- Modify: `client/src/App.jsx`
- Modify: `client/src/features/access/AccessPage.jsx`
- Modify: `client/src/features/home/ExplorerCommandBar.jsx`
- Modify: `client/src/features/home/ManagementPage.jsx`
- Modify: `client/src/App.jsx`
- Modify: `client/src/api/client.js`
- Modify: `client/src/features/auth/IdleLock.jsx`

**Interfaces:**
- `getSessionEvents({ page, limit })` memanggil `GET /auth/session-events` dan mengembalikan data pagination API.
- `SessionLogPage` menerima `onClose` dan menampilkan akun, label event, waktu lokal Indonesia, serta kontrol halaman.
- Route frontend: `/riwayat-sesi`; link hanya tampil di Pengelolaan jika `sessions.view` dimiliki akun.

- [x] Tambahkan label `sessions.view` pada pengelolaan akun agar izin dapat dipilih.
- [x] Buat API client dan halaman daftar riwayat dengan tampilan Bootstrap yang mengikuti halaman pengelolaan saat ini.
- [x] Tambahkan `/riwayat-sesi` ke routing dan pemeriksaan izin `ManagementPage`.
- [x] Tambahkan link **Riwayat Sesi** di panel Settings/Pengelolaan hanya untuk akun dengan `sessions.view`.
- [x] Periksa secara statis akses langsung tanpa izin, label event, pagination, dan format waktu lokal; `npm run lint` dan `npm run build -- --configLoader native` dari `client/` berhasil.

### Review follow-ups

- [x] Catat lock sebelum semua respons `423` dari autentikasi, refresh, dan aktivitas; selesaikan transaksi sebelum mengembalikan error.
- [x] Satukan update waktu login, pembuatan sesi, dan event login dalam satu transaksi.
- [x] Jadikan probe status idle di mode sementara baca-saja dan hentikan polling lock sampai workspace dibuka kembali.
- [x] Sesuaikan stub model pada tes layanan lock yang sudah ada agar tetap terisolasi dari database; tes tidak dijalankan sesuai instruksi.
- [x] Jalankan ulang lint/check/build setelah perbaikan review.
