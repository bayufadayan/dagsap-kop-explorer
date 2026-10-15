import { useState } from "react";
import { Database, FileSpreadsheet, Filter, LayoutGrid, LockKeyhole, LogOut, Settings2, ShieldCheck, SlidersHorizontal } from "lucide-react";
import api from "../../api/client";
import { useAuthStore } from "../../stores/useAuthStore";
import "./ExplorerHome.css";

export default function ExplorerHome() {
  const user = useAuthStore((state) => state.user);
  const clear = useAuthStore((state) => state.clear);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await api.post("/auth/logout");
      clear();
    } catch {
      setLoggingOut(false);
    }
  }

  return (
    <main className="explorer-page">
      <header className="kop-topbar">
        <div className="d-flex align-items-center gap-3">
          <div className="kop-logo">K</div>
          <div className="kop-name">KOP <span>Explorer</span></div>
          <span className="kop-foundation-chip d-none d-sm-inline-flex">Foundation v1.1</span>
        </div>
        <div className="d-flex align-items-center gap-2">
          <span className="kop-username d-none d-sm-block">{user?.actorLabel || "Pengelola"}</span>
          <button className="btn btn-sm kop-icon-button" title="Logout" onClick={handleLogout} disabled={loggingOut} aria-label="Logout"><LogOut size={18}/></button>
        </div>
      </header>
      <div className="explorer-content">
        <div className="explorer-heading">
          <div><div className="small text-secondary mb-1">Kas Operasional Pusat</div><h1>Data Explorer</h1><p>Telusuri dan analisis laporan KOP dari satu tempat.</p></div>
          <div className="foundation-status"><ShieldCheck size={15}/> Session aktif</div>
        </div>
        <div className="explorer-empty">
          <div className="explorer-empty-icon"><Database size={27}/></div>
          <h2>Fondasi aplikasi sudah disiapkan</h2>
          <p>Data transaksi belum ditampilkan karena endpoint Explorer dan Import Engine akan dibangun di tahap berikutnya. Tidak ada data perusahaan yang ditanamkan sebagai contoh.</p>
          <div className="d-flex flex-wrap justify-content-center gap-2 mt-3">
            <span className="kop-feature-tag"><FileSpreadsheet size={15}/> Import Excel — tahap berikutnya</span>
            <span className="kop-feature-tag"><Filter size={15}/> Filter & search</span>
            <span className="kop-feature-tag"><LayoutGrid size={15}/> Chart & Pivot</span>
          </div>
        </div>
      </div>
      <div className="kop-floating-toolbar" aria-label="Fitur yang akan dikembangkan">
        <span title="Import, belum tersedia" className="kop-tool-disabled"><FileSpreadsheet size={19}/></span>
        <span title="Filter, belum tersedia" className="kop-tool-disabled"><SlidersHorizontal size={19}/></span>
        <span title="Settings UI, belum tersedia" className="kop-tool-disabled"><Settings2 size={19}/></span>
      </div>
      <footer className="kop-footnote"><LockKeyhole size={13}/> Database & permission-based access · KOP Explorer</footer>
    </main>
  );
}
