import "./MasterSettingsPanel.css";

import { useQuery } from "@tanstack/react-query";
import {
  BookUser,
  Building2,
  ChevronLeft,
  ChevronRight,
  History,
  Plus,
  Search,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useAuthStore } from "../../../stores/useAuthStore";
import { getMasterData } from "../api/mastersApi";
import CoaImport from "./CoaImport";
import MasterEditorForm from "./MasterEditorForm";
import MasterHistory from "./MasterHistory";
import MasterReset from "./MasterReset";

export default function MasterSettingsPanel({ onClose, page: isPage = false }) {
  const user = useAuthStore((state) => state.user);
  const canManage = Boolean(user?.permissions?.includes("masters.manage"));
  const canResetAny = Boolean(user?.permissions?.some((permission) => permission.startsWith("masters.reset.")));
  const canAudit = Boolean(user?.permissions?.includes("audit.view"));
  const [type, setType] = useState("accounts");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [includeInactive, setIncludeInactive] = useState(true);
  const [page, setPage] = useState(1);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [historyRecord, setHistoryRecord] = useState(null);
  const [notice, setNotice] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const query = useQuery({
    queryKey: ["master-data", type, search, includeInactive, page],
    queryFn: () =>
      getMasterData(type, {
        q: search,
        include_inactive: String(includeInactive),
        page,
        limit: 20,
      }),
    enabled: canManage,
  });
  const departments = useQuery({
    queryKey: ["master-data", "departments", "all", true],
    queryFn: () => getMasterData("departments", { include_inactive: "true", limit: 100 }),
    enabled: canManage && type === "pic-mappings",
  });

  useEffect(() => {
    function handleKeyDown(event) {
      if (!isPage && event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, isPage]);

  function switchType(next) {
    setType(next);
    setQ("");
    setSearch("");
    setPage(1);
    setEditing(null);
    setEditorOpen(false);
    setHistoryRecord(null);
    setNotice("");
    setImportOpen(false);
    setResetOpen(false);
  }

  function openEditor(record) {
    setEditing(record);
    setEditorOpen(true);
    setHistoryRecord(null);
    setNotice("");
  }
  function saved(message) {
    setEditorOpen(false);
    setEditing(null);
    setNotice(message);
  }
  const rows = query.data?.rows || [];
  const meta = query.data?.pagination;

  return (
    <div
      className={isPage ? "management-page-content" : "master-overlay"}
      role="presentation"
      onMouseDown={(event) => {
        if (!isPage && event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="master-panel"
        role={isPage ? undefined : "dialog"}
        aria-modal={isPage ? undefined : "true"}
        aria-labelledby="master-panel-title"
      >
        <header className="master-panel-top">
          <div>
            <span className="master-panel-eyebrow">Settings / Referensi Data</span>
            <h2 id="master-panel-title">Master Data</h2>
            <p>Kelola COA, divisi, PIC, Departemen, dan Asal KOP.</p>
          </div>
          <button
            type="button"
            className="master-plain-icon"
            aria-label="Tutup pengaturan"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        {!canManage && !canResetAny ? (
          <div className="alert alert-warning mx-3">
            Akun tidak memiliki permission masters.manage.
          </div>
        ) : (
          <>
            <nav className="master-tabs" aria-label="Jenis master data">
              <button
                type="button"
                className={type === "accounts" ? "active" : ""}
                onClick={() => switchType("accounts")}
              >
                <Wallet size={17} /> COA
              </button>
              <button
                type="button"
                className={type === "departments" ? "active" : ""}
                onClick={() => switchType("departments")}
              >
                <Building2 size={17} /> Divisi
              </button>
              <button
                type="button"
                className={type === "pic-mappings" ? "active" : ""}
                onClick={() => switchType("pic-mappings")}
              >
                <BookUser size={17} /> PIC Mapping
              </button>
              <button
                type="button"
                className={type === "depo-cabang" ? "active" : ""}
                onClick={() => switchType("depo-cabang")}
              >
                <Building2 size={17} /> Departemen
              </button>
              <button
                type="button"
                className={type === "kop-origins" ? "active" : ""}
                onClick={() => switchType("kop-origins")}
              >
                <Building2 size={17} /> Asal KOP
              </button>
            </nav>
            <div className="master-panel-body">
              {notice && (
                <div className="alert alert-success py-2 small" role="status">
                  {notice}
                </div>
              )}
              {historyRecord ? (
                <MasterHistory
                  type={type}
                  record={historyRecord}
                  onBack={() => setHistoryRecord(null)}
                />
              ) : (
                <>
                  <div className="master-tools">
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        setPage(1);
                        setSearch(q.trim());
                      }}
                      className="master-search"
                    >
                      <Search size={17} />
                      <input
                        aria-label="Cari master"
                        value={q}
                        onChange={(event) => setQ(event.target.value)}
                        placeholder={
                          type === "accounts" ? "Cari kode atau nama akun..." : "Cari nama..."
                        }
                      />
                      <button type="submit">Cari</button>
                    </form>
                    <label className="master-toggle">
                      <input
                        type="checkbox"
                        checked={includeInactive}
                        onChange={(event) => {
                          setIncludeInactive(event.target.checked);
                          setPage(1);
                        }}
                      />{" "}
                      Tampilkan nonaktif
                    </label>
                    {user?.permissions?.includes(`masters.reset.${type}`) && user?.originScope === null && <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => { setResetOpen(true); setImportOpen(false); setEditorOpen(false); }}>Reset {type === "accounts" ? "COA" : type === "departments" ? "Divisi" : type === "pic-mappings" ? "PIC Mapping" : type === "depo-cabang" ? "Departemen" : "Asal KOP"}</button>}
                    {canManage && (type !== "kop-origins" || user?.originScope === null) && ["accounts", "depo-cabang", "departments", "kop-origins"].includes(type) && <button type="button" className="btn btn-outline-secondary btn-sm master-add" onClick={() => { setImportOpen(true); setResetOpen(false); setEditorOpen(false); setNotice(""); }}><Upload size={16} /> Import Excel</button>}
                    <button
                      type="button"
                      className="btn btn-kop btn-sm master-add"
                      disabled={!canManage || (type === "kop-origins" && user?.originScope !== null)}
                      onClick={() => openEditor(null)}
                    >
                      <Plus size={17} /> Tambah
                    </button>
                  </div>
                  {importOpen && ["accounts", "depo-cabang", "departments", "kop-origins"].includes(type) && <CoaImport type={type} onClose={() => setImportOpen(false)} onImported={() => query.refetch()} />}
                  {resetOpen && <MasterReset key={type} type={type} label={type === "accounts" ? "COA" : type === "departments" ? "Divisi" : type === "pic-mappings" ? "PIC Mapping" : type === "depo-cabang" ? "Departemen" : "Asal KOP"} onClose={() => setResetOpen(false)} onReset={async () => { if (canManage) await query.refetch(); setNotice("Reset master berhasil."); }} />}
                  <div className="master-workspace">
                    <div className="master-table-area">
                      {query.isLoading && (
                        <div className="master-message">Memuat master data...</div>
                      )}
                      {query.isError && (
                        <div className="alert alert-danger small">
                          Gagal memuat master.{" "}
                          <button
                            className="btn btn-sm btn-outline-danger"
                            type="button"
                            onClick={() => query.refetch()}
                          >
                            Coba lagi
                          </button>
                        </div>
                      )}
                      {!query.isLoading && !query.isError && rows.length === 0 && (
                        <div className="master-message">
                          Belum ada data master. Gunakan tombol Tambah untuk membuat referensi baru.
                        </div>
                      )}
                      {rows.length > 0 && (
                        <div className="table-responsive">
                          <table className="table table-sm align-middle master-table">
                            <thead>
                              <tr>
                                {type === "accounts" && <th scope="col">No. Akun</th>}
                                <th scope="col">Nama</th>
                                {type === "accounts" && <><th scope="col">Tipe</th><th scope="col">Dr/Cr</th><th scope="col">Catatan</th></>}
                                {type === "depo-cabang" && <><th scope="col">Kode FINA</th><th scope="col">Kode induk</th><th scope="col">Nama induk</th></>}
                                {type === "pic-mappings" && <th scope="col">Divisi</th>}
                                <th scope="col">Status</th>
                                <th scope="col">Versi</th>
                                <th scope="col" className="text-end">
                                  Aksi
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map((row) => (
                                <tr key={row.id}>
                                  {type === "accounts" && (
                                    <td>
                                      <code>{row.code}</code>
                                    </td>
                                  )}
                                  <td className="master-row-name">{row.name}</td>
                                  {type === "accounts" && <><td>{row.type || "-"}</td><td>{row.dr_cr || "-"}</td><td className="master-account-notes" title={row.notes || undefined}>{row.notes || "-"}</td></>}
                                  {type === "depo-cabang" && <><td>{row.fina_department_code || "-"}</td><td>{row.fina_parent_department_code || "-"}</td><td>{row.parent_department_name || "-"}</td></>}
                                  {type === "pic-mappings" && (
                                    <td>{row.department?.name || "-"}</td>
                                  )}
                                  <td>
                                    <span
                                      className={
                                        row.is_active ? "master-active" : "master-inactive"
                                      }
                                    >
                                      {row.is_active ? "Aktif" : "Nonaktif"}
                                    </span>
                                  </td>
                                  <td className="text-secondary">{row.version}</td>
                                  <td>
                                    <div className="master-row-actions">
                                      <button
                                        type="button"
                                        disabled={user?.originScope !== null}
                                        title={
                                          user?.originScope !== null
                                            ? "Perubahan master bersama memerlukan cakupan Semua Asal KOP"
                                            : undefined
                                        }
                                        onClick={() => openEditor(row)}
                                      >
                                        Ubah
                                      </button>
                                      {canAudit && (
                                        <button
                                          type="button"
                                          title="Riwayat master"
                                          aria-label={`Riwayat ${row.name}`}
                                          onClick={() => {
                                            setHistoryRecord(row);
                                            setEditorOpen(false);
                                          }}
                                        >
                                          <History size={16} />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {meta && (
                        <div className="master-pagination">
                          <span>{meta.total} record</span>
                          <div>
                            <button
                              type="button"
                              disabled={page <= 1}
                              onClick={() => setPage(page - 1)}
                              aria-label="Halaman sebelumnya"
                            >
                              <ChevronLeft size={16} />
                            </button>
                            <span>
                              {page} / {meta.total_pages || 1}
                            </span>
                            <button
                              type="button"
                              disabled={page >= (meta.total_pages || 1)}
                              onClick={() => setPage(page + 1)}
                              aria-label="Halaman berikutnya"
                            >
                              <ChevronRight size={16} />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    {editorOpen && (
                      <MasterEditorForm
                        key={`${type}:${editing?.id || "new"}`}
                        type={type}
                        initial={editing}
                        departments={departments.data?.rows || []}
                        onClose={() => setEditorOpen(false)}
                        onSaved={saved}
                      />
                    )}
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
