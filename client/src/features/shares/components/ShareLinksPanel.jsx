import "./ShareLinksPanel.css";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCopy, ExternalLink, Link2, RefreshCw, ShieldOff, X } from "lucide-react";
import { useState } from "react";

import { getReports } from "../../explorer/api/explorerApi";
import { getApiErrorMessage } from "../../explorer/helper/explorerFormat";
import { getSavedViews } from "../../views/api/viewsApi";
import {
  createShareLink,
  getShareAudit,
  getShareLinks,
  revokeShareLink,
  rotateShareLink,
} from "../api/sharesApi";

export default function ShareLinksPanel({ defaultViewId = "", canManageViews, onClose }) {
  const queryClient = useQueryClient();
  const linksQuery = useQuery({ queryKey: ["share-links"], queryFn: getShareLinks });
  const viewsQuery = useQuery({
    queryKey: ["saved-views"],
    queryFn: getSavedViews,
    enabled: canManageViews,
  });
  const reportsQuery = useQuery({ queryKey: ["reports"], queryFn: () => getReports() });
  const [recipient, setRecipient] = useState("");
  const [savedViewId, setSavedViewId] = useState(defaultViewId);
  const [scope, setScope] = useState("all");
  const [reportId, setReportId] = useState("");
  const [writePermissions, setWritePermissions] = useState([]);
  const canImport = writePermissions.includes("imports.create");
  const hasWrite = writePermissions.some((code) => code !== "explorer.export");
  const [expiry, setExpiry] = useState("");
  const [issuedLink, setIssuedLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState("");
  const [auditId, setAuditId] = useState("");
  const auditQuery = useQuery({
    queryKey: ["share-audit", auditId],
    queryFn: () => getShareAudit(auditId),
    enabled: Boolean(auditId),
  });

  async function perform(callback) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await callback();
      await queryClient.invalidateQueries({ queryKey: ["share-links"] });
      return true;
    } catch (err) {
      setError(getApiErrorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function makeUrl(token) {
    return `${window.location.origin}${window.location.pathname}${window.location.search}#token=${encodeURIComponent(token)}`;
  }

  async function create(event) {
    event.preventDefault();
    if (hasWrite && !expiry) {
      setError("Tautan dengan izin menulis wajib memiliki masa berlaku.");
      return;
    }
    setIssuedLink("");
    const ok = await perform(async () => {
      const result = await createShareLink({
        recipient_label: recipient.trim(),
        saved_view_id: savedViewId || null,
        scope_type: scope,
        scope_report_id: scope === "report" ? reportId : null,
        expires_at: expiry ? new Date(expiry).toISOString() : null,
        permissions: ["explorer.view", ...writePermissions],
      });
      setIssuedLink(makeUrl(result.token));
      setNotice("Tautan berhasil dibuat. Salin sekarang; token tidak bisa dilihat kembali.");
      setRecipient("");
    });
    if (ok) setAction(null);
  }

  async function confirmAction() {
    if (!action || reason.trim().length < 3) return;
    setIssuedLink("");
    const ok = await perform(async () => {
      if (action.kind === "rotate") {
        const result = await rotateShareLink(action.id, reason.trim());
        setIssuedLink(makeUrl(result.token));
        setNotice(
          "Token lama dan sesi penerima sebelumnya sudah dicabut. Salin tautan baru sekarang.",
        );
      } else {
        await revokeShareLink(action.id, reason.trim());
        setNotice("Tautan dicabut dan sesi penerima dinonaktifkan.");
      }
      await queryClient.invalidateQueries({ queryKey: ["share-audit", action.id] });
    });
    if (ok) {
      setAction(null);
      setReason("");
    }
  }

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(issuedLink);
      setNotice("Tautan disalin. Bagikan hanya kepada penerima yang dituju.");
    } catch {
      setError("Gagal menyalin otomatis. Salin teks tautan secara manual.");
    }
  }

  return (
    <div
      className="share-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="share-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-heading"
      >
        <header className="share-heading">
          <div>
            <span className="small text-success fw-semibold">KAS OPERASIONAL DEE</span>
            <h2 id="share-heading">
              <Link2 size={22} /> Share Links
            </h2>
            <p>Buat akses penerima tanpa login, batasi data dan cabut kapan saja.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup Share Links">
            <X size={20} />
          </button>
        </header>
        <div className="share-body">
          {error && (
            <div className="alert alert-danger small" role="alert">
              {error}
            </div>
          )}
          {notice && (
            <div className="alert alert-success small" role="status">
              {notice}
            </div>
          )}
          {issuedLink && (
            <div className="share-issued">
              <strong>Tautan baru: hanya ditampilkan sekali</strong>
              <p>Salin sebelum menutup panel. Jangan simpan di dokumen publik.</p>
              <textarea readOnly value={issuedLink} rows={3} aria-label="Tautan baru" />
              <div className="share-actions">
                <button type="button" className="btn btn-sm btn-kop" onClick={copyUrl}>
                  <ClipboardCopy size={15} /> Salin tautan
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setIssuedLink("")}
                >
                  Selesai
                </button>
              </div>
            </div>
          )}
          <form onSubmit={create} className="share-form">
            <h3>Buat tautan baru</h3>
            <label>
              Nama penerima{" "}
              <input
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                maxLength={160}
                minLength={2}
                required
                placeholder="Contoh: Direktur Operasional"
                disabled={busy}
              />
            </label>
            <label>
              Saved View (opsional){" "}
              <select
                value={hasWrite ? "" : savedViewId}
                onChange={(e) => setSavedViewId(e.target.value)}
                disabled={busy || !canManageViews || hasWrite}
              >
                <option value="">Explorer umum</option>
                {(viewsQuery.data || []).map((view) => (
                  <option key={view.id} value={view.id}>
                    {view.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="share-form-grid">
              <label>
                Cakupan data{" "}
                <select
                  value={scope}
                  onChange={(e) => {
                    setScope(e.target.value);
                    setReportId("");
                  }}
                  disabled={busy}
                >
                  <option value="all">Semua laporan</option>
                  <option value="report">Satu laporan</option>
                </select>
              </label>
              {scope === "report" && (
                <label>
                  Pilih laporan{" "}
                  <select
                    value={reportId}
                    onChange={(e) => setReportId(e.target.value)}
                    required
                    disabled={busy}
                  >
                    <option value="">Pilih...</option>
                    {(reportsQuery.data || []).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.month}/{r.year}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="share-permissions">
              <strong>Permissions</strong>
              <p className="share-hint">
                explorer.view selalu aktif. Centang izin tambahan hanya bila diperlukan.
              </p>
              {[
                ["explorer.export", "Export Excel (read-only)"],
                ["imports.create", "Import Excel baru"],
                ["transactions.edit", "Edit transaksi"],
                ["transactions.delete", "Hapus sementara"],
                ["transactions.restore", "Pulihkan dari Trash"],
                ["transactions.overwrite", "Overwrite dari import (butuh imports.create)"],
              ].map(([code, label]) => (
                <label className="share-check" key={code}>
                  <input
                    type="checkbox"
                    checked={writePermissions.includes(code)}
                    disabled={busy || (code === "transactions.overwrite" && !canImport)}
                    onChange={(e) => {
                      setWritePermissions((previous) => {
                        const next = e.target.checked
                          ? [...previous, code]
                          : previous.filter((item) => item !== code);
                        return code === "imports.create" && !e.target.checked
                          ? next.filter((item) => item !== "transactions.overwrite")
                          : next;
                      });
                      if (e.target.checked && code !== "explorer.export") setSavedViewId("");
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
            <p className="share-hint">
              Izin menulis wajib memiliki masa berlaku dan tidak dapat digabung dengan Saved View.
              Jika memberi akses semua laporan, izin menulis berlaku untuk semua laporan.
            </p>
            <label>
              Masa berlaku {hasWrite ? "(wajib)" : "(opsional)"}
              <input
                type="datetime-local"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                required={hasWrite}
                disabled={busy}
              />
            </label>
            <p className="share-hint">
              Saved View adalah Live View. Data terbaru tetap mengikuti MySQL. Filter pada Saved
              View ditegakkan sebagai batas maksimum akses.
            </p>
            <button
              type="submit"
              className="btn btn-kop"
              disabled={
                busy ||
                recipient.trim().length < 2 ||
                (scope === "report" && !reportId) ||
                (hasWrite && !expiry)
              }
            >
              Buat Share Link
            </button>
          </form>
          <section className="share-list">
            <div className="share-list-header">
              <h3>Daftar tautan</h3>
              <button
                type="button"
                title="Muat ulang"
                onClick={() => linksQuery.refetch()}
                disabled={busy}
              >
                <RefreshCw size={17} />
              </button>
            </div>
            {linksQuery.isLoading && <p className="share-hint">Memuat tautan...</p>}
            {linksQuery.isError && (
              <p className="text-danger small">{getApiErrorMessage(linksQuery.error)}</p>
            )}
            {(linksQuery.data || []).map((link) => {
              const inactive = Boolean(
                link.revoked_at || (link.expires_at && new Date(link.expires_at) <= new Date()),
              );
              const scopedReport = (reportsQuery.data || []).find(
                (report) => report.id === link.scope_report_id,
              );
              const scopeLabel =
                link.scope_type === "all"
                  ? "Semua laporan"
                  : scopedReport
                    ? `Laporan ${scopedReport.month}/${scopedReport.year}`
                    : "Satu laporan";
              return (
                <article key={link.id} className="share-card">
                  <div className="share-card-top">
                    <strong>{link.recipient_label}</strong>
                    <span className={inactive ? "text-danger" : "text-success"}>
                      {inactive ? "Tidak aktif" : "Aktif"}
                    </span>
                  </div>
                  <div className="share-hint">
                    {scopeLabel} · {link.saved_view_id ? "Saved View" : "Explorer umum"} ·{" "}
                    {(link.permissions || []).join(", ")}
                  </div>
                  <div className="share-hint">
                    Dibuat: {new Date(link.created_at).toLocaleString("id-ID")} · Kedaluwarsa:{" "}
                    {link.expires_at
                      ? new Date(link.expires_at).toLocaleString("id-ID")
                      : "Tidak ada"}
                  </div>
                  <div className="share-actions">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => setAuditId(auditId === link.id ? "" : link.id)}
                    >
                      Audit
                    </button>
                    {!inactive && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => {
                            setAction({ id: link.id, kind: "rotate" });
                            setReason("");
                          }}
                        >
                          <RefreshCw size={14} /> Rotasi
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => {
                            setAction({ id: link.id, kind: "revoke" });
                            setReason("");
                          }}
                        >
                          <ShieldOff size={14} /> Cabut
                        </button>
                      </>
                    )}
                  </div>
                  {action?.id === link.id && (
                    <div className="share-action-confirm">
                      <strong>{action.kind === "rotate" ? "Ganti token?" : "Cabut tautan?"}</strong>
                      <p className="share-hint">Sesi penerima lama akan langsung dicabut.</p>
                      <input
                        placeholder="Alasan (minimal 3 karakter)"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        maxLength={1000}
                      />
                      <div className="share-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-kop"
                          disabled={busy || reason.trim().length < 3}
                          onClick={confirmAction}
                        >
                          Konfirmasi
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => setAction(null)}
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                  {auditId === link.id && (
                    <div className="share-audit">
                      <strong>Riwayat akses (100 terbaru)</strong>
                      {auditQuery.isLoading && <p>Memuat...</p>}
                      {auditQuery.isError && (
                        <p className="text-danger">{getApiErrorMessage(auditQuery.error)}</p>
                      )}
                      {(auditQuery.data || []).map((entry) => (
                        <div key={entry.id}>
                          {new Date(entry.created_at).toLocaleString("id-ID")} · {entry.event_type}{" "}
                          · {entry.actor_label_snapshot}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
            {!linksQuery.isLoading && !(linksQuery.data || []).length && (
              <p className="share-hint">Belum ada Share Link.</p>
            )}
          </section>
          <p className="share-hint">
            <ExternalLink size={13} /> Siapa pun yang memegang link dapat mengakses sesuai izin.
            Nama penerima adalah label audit, bukan verifikasi identitas. Uji di Incognito agar
            cookie sesi Admin tidak tertimpa.
          </p>
        </div>
      </section>
    </div>
  );
}
