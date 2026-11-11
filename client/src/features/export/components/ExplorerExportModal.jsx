import "./ExplorerExportModal.css";

import { Download, FileSpreadsheet, X } from "lucide-react";
import { useState } from "react";

import { downloadExplorerExcel } from "../../explorer/api/explorerApi";
import { getApiErrorMessage } from "../../explorer/helper/explorerFormat";

export default function ExplorerExportModal({ filters, sortBy, sortOrder, total, onClose }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  async function handleExport() {
    setWorking(true);
    setError("");
    try {
      await downloadExplorerExcel({ ...filters, sort_by: sortBy, sort_order: sortOrder });
      onClose();
    } catch (err) {
      setError(
        getApiErrorMessage(err) || "Export Excel gagal. Pastikan sesi dan permission masih aktif.",
      );
    } finally {
      setWorking(false);
    }
  }

  return (
    <div
      className="kop-export-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !working) onClose();
      }}
    >
      <section
        className="kop-export-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="kop-export-heading"
      >
        <header className="kop-export-header">
          <div>
            <h2 id="kop-export-heading">
              <FileSpreadsheet size={20} /> Export Excel
            </h2>
            <p>Unduh seluruh hasil filter Data Explorer dalam format .xlsx.</p>
          </div>
          <button type="button" aria-label="Tutup export" disabled={working} onClick={onClose}>
            <X size={19} />
          </button>
        </header>
        <div className="kop-export-body">
          {error && (
            <div className="alert alert-danger small" role="alert">
              {error}
            </div>
          )}
          <div className="kop-export-count">
            <strong>{total === undefined ? "-" : Number(total).toLocaleString("id-ID")}</strong>
            <span>record sesuai filter saat ini</span>
          </div>
          <p>
            Hasil export mengikuti filter dan urutan yang aktif, mencakup semua halaman. Kolom ID
            transaksi, Version, dan metadata laporan ditambahkan untuk penelusuran. Saldo tetap
            menggunakan nilai sumber Excel.
          </p>
          <p className="kop-export-hint">
            Maksimal 1.048.572 record per unduhan sesuai batas baris Excel. Nilai nominal besar yang
            berisiko kehilangan presisi Excel disimpan sebagai teks. Saat ini import ulang belum
            menggunakan kolom ID hasil export.
          </p>
          <div className="kop-export-actions">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              disabled={working}
              onClick={onClose}
            >
              Batal
            </button>
            <button
              type="button"
              className="btn btn-sm btn-kop"
              disabled={working}
              onClick={handleExport}
            >
              <Download size={16} />
              {working ? "Menyiapkan file..." : "Unduh Excel"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
