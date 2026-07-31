# KOP Explorer

Frontend KOP Explorer untuk mengimpor, melihat, dan menelusuri data KOP perusahaan dalam ekosistem SPID.

## Fitur saat ini

- Import file Excel melalui file picker
- Tampilan data contoh menggunakan AG Grid
- Pencarian, sorting, dan filtering data
- Resize dan pinned columns
- Pagination dan pilihan jumlah data per halaman
- Tampilan responsif

> Validasi dan pemrosesan file Excel masih dalam tahap pengembangan.

## Teknologi

- React
- Vite
- AG Grid Community
- Lucide React
- CSS custom properties

## Menjalankan aplikasi

```bash
npm install
npm run dev
```

Salin `.env.example` menjadi `.env` sebelum menjalankan aplikasi.

Aplikasi berjalan di `http://localhost:5173`.

## Perintah yang tersedia

```bash
npm run dev      # Menjalankan development server
npm run build    # Membuat production build
npm run lint     # Memeriksa kualitas kode
npm run format   # Merapikan format kode
npm run preview  # Melihat hasil production build
```

## Struktur utama

```text
src/
├── components/            # Komponen layout dan UI umum
├── constants/             # Nilai konstan aplikasi
├── data/                  # Data sementara untuk development
└── pages/
    └── KopExplorer/
        ├── components/    # Tabel dan konfigurasi AG Grid
        ├── hooks/         # Logic import file dan tabel
        ├── KopExplorerPage.jsx
        └── KopExplorerPage.css
```
