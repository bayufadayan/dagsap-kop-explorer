# Penegasan warna Excel Inspector

Tanggal pengerjaan: 2026-11-12

## Perubahan

Kontras teks sekunder, header tabel, garis tabel, batas input, tombol outline, dan status validasi dipertegas di dalam modal Excel Inspector. Sorotan visual dan tata letak komponen tetap sama. Aturan warna dibatasi ke modal tersebut.

## File yang diubah

- `client/src/features/imports/components/ImportInspectorModal.css`
- `client/src/features/imports/components/ImportManualRows.css`

## Panduan integrasi manual

Pada `.kop-import-dialog` di `ImportInspectorModal.css`, ganti/isi custom properties berikut agar nilai-nilai itu berlaku hanya di dalam modal:

```css
--kop-ink-soft: #34453b;
--kop-muted: #4f5e54;
--kop-line: #b0bdb4;
--kop-line-strong: #84948a;
```

Pastikan stylesheet tersebut juga memuat aturan berikut untuk teks Bootstrap, kontrol form, filter/status, dan tabel:

```css
.kop-import-dialog .form-select,
.kop-import-dialog .form-control {
  border-color: var(--kop-line-strong);
  color: var(--kop-ink);
}

.kop-import-dialog .text-secondary {
  color: var(--kop-muted) !important;
}

.kop-import-dialog .text-danger {
  color: var(--kop-danger) !important;
}

.kop-import-dialog .text-success {
  color: var(--kop-green-dark) !important;
}

.kop-import-dialog .btn-outline-secondary {
  --bs-btn-color: #34453b;
  --bs-btn-border-color: #84948a;
  --bs-btn-hover-color: var(--kop-ink);
  --bs-btn-hover-bg: #e7ece8;
  --bs-btn-hover-border-color: #34453b;
}

.kop-import-table-wrap table {
  --bs-table-border-color: var(--kop-line);
}

.kop-import-table-wrap th {
  background: #e7ece8;
  color: #34473b;
}
```

Di `ImportManualRows.css`, pertahankan warna header dan batas tombol dalam modal seperti berikut:

```css
.kop-import-manual-table thead th {
  color: var(--kop-muted);
  background: #e7ece8;
}

.kop-import-manual-remove {
  border: 1px solid var(--kop-line-strong);
}
```

## Pemeriksaan

Contrast checker mencatat rasio 10.19:1 untuk teks sekunder utama pada putih, 8.32:1 untuk header tabel pada latar header, dan 3.19:1 untuk batas kontrol pada putih. Status error, sukses, dan peringatan masing-masing 6.42:1, 6.88:1, dan 5.39:1 pada latar terang. Tidak menjalankan automated tests sesuai arahan pengguna.
