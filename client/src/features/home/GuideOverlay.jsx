import 'driver.js/dist/driver.css';
import './GuideOverlay.css';

import { driver } from 'driver.js';
import { useEffect, useRef } from 'react';

export default function GuideOverlay({ mode, stage, onClose }) {
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!mode) return undefined;
    let cleaning = false;
    const instance = driver({
      animate: false,
      allowClose: true,
      allowPageInteraction: mode === 'import',
      overlayClickBehavior: 'none',
      popoverClass: 'kop-guide-popover',
      nextBtnText: 'Lanjut',
      prevBtnText: 'Kembali',
      doneBtnText: 'Selesai',
      closeBtnLabel: 'Tutup panduan',
      onDestroyed: () => { if (!cleaning) onCloseRef.current(); },
    });
    if (mode === 'complete') {
      instance.highlight({ element: '.workspace-content', popover: { title: 'Import selesai', description: 'Transaksi yang disimpan tersedia di ruang kerja sesuai periode dan filter yang dipilih.', showButtons: ['close'] } });
    } else if (mode === 'tour') {
      const steps = [
        { element: '.floating-toolbar', popover: { title: 'Alat kerja', description: 'Gunakan tombol di sini untuk membuka data, filter, pengaturan, dan panduan.' } },
        { element: '.workspace-content', popover: { title: 'Ruang kerja', description: 'Lihat transaksi dan informasi sesuai akses akunmu di sini.' } },
        { element: '.floating-workspace-account', popover: { title: 'Akun', description: 'Buka menu akun untuk melihat informasi akun dan keluar.' } },
      ].filter((step) => document.querySelector(step.element)?.getClientRects().length);
      if (!steps.length) { onCloseRef.current(); return undefined; }
      instance.setSteps(steps);
      instance.drive();
    } else {
      const steps = {
        file: { element: '.kop-import-file-picker', title: 'Pilih file Excel', description: 'Pilih file laporan .xlsx atau .xls. Panduan lanjut setelah file berhasil dibaca.' },
        config: { element: '.kop-import-settings', title: 'Periksa pengaturan', description: 'Periksa Asal KOP, periode, sheet, header, mapping, dan baris bermasalah. Jika siap, tekan Validasi Data.' },
        draft: { element: '[data-guide="import-review-toggle"]', title: 'Periksa hasil validasi', description: 'Periksa hasil validasi dan pilih Review & Commit untuk melanjutkan.' },
        review: { element: '.kop-import-dialog', title: 'Review dan simpan', description: 'Periksa keputusan dan masalah yang perlu diselesaikan. Tekan simpan dan konfirmasi jika data sudah benar.' },
        saved: { element: '.kop-import-close', title: 'Import tersimpan', description: 'Tutup jendela ini untuk melihat transaksi di ruang kerja.' },
      };
      const current = steps[stage];
      if (!current || !document.querySelector(current.element)) return undefined;
      instance.highlight({ element: current.element, popover: { title: current.title, description: current.description, showButtons: ['close'] } });
    }
    return () => { cleaning = true; instance.destroy(); };
  }, [mode, stage]);

  return null;
}
