import "./GuestReminderModal.css";

import { ShieldCheck } from "lucide-react";
import { useEffect, useRef } from "react";

export default function GuestReminderModal({ onContinue, onLogin }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialogRef.current.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="guest-reminder-modal"
      aria-labelledby="guest-reminder-heading"
      aria-describedby="guest-reminder-description"
      onCancel={onContinue}
      onClick={(event) => {
        if (event.target === event.currentTarget) onContinue();
      }}
    >
      <div className="guest-reminder-content">
        <ShieldCheck className="guest-reminder-icon" size={28} aria-hidden="true" />
        <h2 id="guest-reminder-heading">Kamu sedang memakai mode sementara</h2>
        <div id="guest-reminder-description">
          <p>
            Data Excel hanya dipakai untuk eksplorasi dan tidak tersimpan ke database. Data hilang
            saat halaman ditutup atau dimuat ulang.
          </p>
          <p>Untuk menyimpan, login lalu lakukan import dan konfirmasi.</p>
        </div>
        <div className="guest-reminder-actions">
          <button type="button" className="btn btn-kop" onClick={onLogin}>
            Login
          </button>
          <button type="button" className="btn btn-outline-secondary" onClick={onContinue}>
            Lanjut eksplorasi
          </button>
        </div>
      </div>
    </dialog>
  );
}
