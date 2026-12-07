# Lock Dummy Privacy Implementation Plan

**Goal:** Saat workspace akun terkunci, lepaskan data dan form dari halaman dan tampilkan latar dummy; mode sementara tetap tersedia.
**Architecture:** App menentukan apakah mode sementara aktif dan mempertahankan pengelola lock. Saat workspace terkunci, konten workspace dilepas, cache query/mutasi dibersihkan, dan respons lama diabaikan dengan generasi lock. API unlock dan status tetap tersedia. Latar lock dibuat dari bentuk CSS statis.
**Tech stack:** React, Zustand, TanStack Query, Axios, CSS, Node tests.
**Spec:** docs/superpowers/specs/2026-12-07-lock-dummy-privacy-design.md

- [ ] Uji mode sementara, status lock dan respons API yang tiba sesudah lock sebelum implementasi.
- [ ] Integrasikan penghapusan workspace, portal, cache dan respons lama tanpa mengubah durasi idle.
- [ ] Buat latar dummy blur dan periksa aksesibilitas serta layar kecil.
- [ ] Uji unlock, multi-tab, permintaan tertunda, mode sementara dan data tersimpan; jalankan tes, lint, build dan pemeriksaan browser bila tersedia.
