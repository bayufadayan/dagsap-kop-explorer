import "./SavedViewsPanel.css";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookmarkCheck,
  Check,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";

import { getApiErrorMessage } from "../../explorer/helper/explorerFormat";
import { createSavedView, deleteSavedView, getSavedViews, updateSavedView } from "../api/viewsApi";
import { EXPLORER_COLUMNS } from "../helper/viewsColumns";

export default function SavedViewsPanel({
  filters,
  sortBy,
  sortOrder,
  showAdvanced,
  viewMode,
  chartDimension,
  chartMetric,
  pivotRowDimension,
  pivotColumnDimension,
  pivotMetric,
  visibleColumns,
  onVisibleColumnsChange,
  onApply,
  onShare,
  onClose,
}) {
  const queryClient = useQueryClient();
  const viewsQuery = useQuery({ queryKey: ["saved-views"], queryFn: getSavedViews });
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [renaming, setRenaming] = useState(null);
  const [renameName, setRenameName] = useState("");
  const [renameDescription, setRenameDescription] = useState("");
  const [deleting, setDeleting] = useState(null);
  const views = viewsQuery.data || [];

  function currentConfig() {
    return {
      filters: { ...filters },
      sort_by: sortBy,
      sort_order: sortOrder,
      columns: [...visibleColumns],
      mode: viewMode,
      chart_dimension: chartDimension,
      chart_metric: chartMetric,
      pivot_row_dimension: pivotRowDimension,
      pivot_column_dimension: pivotColumnDimension,
      pivot_metric: pivotMetric,
      show_advanced: showAdvanced,
    };
  }

  async function perform(action, successMessage) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ["saved-views"] });
      setNotice(successMessage);
      return true;
    } catch (err) {
      setError(getApiErrorMessage(err));
      if (err.response?.status === 409)
        await queryClient.invalidateQueries({ queryKey: ["saved-views"] });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(event) {
    event.preventDefault();
    const saved = await perform(
      () =>
        createSavedView({
          name: name.trim(),
          description: description.trim() || null,
          view_config: currentConfig(),
        }),
      "Tampilan berhasil disimpan. Isi transaksi tetap mengikuti database terbaru.",
    );
    if (saved) {
      setName("");
      setDescription("");
    }
  }

  async function handleRename(event, view) {
    event.preventDefault();
    const saved = await perform(
      () =>
        updateSavedView(view.id, {
          expected_version: view.version,
          name: renameName.trim(),
          description: renameDescription.trim() || null,
        }),
      "Nama Saved View berhasil diperbarui.",
    );
    if (saved) setRenaming(null);
  }

  function toggleColumn(column) {
    const selected = visibleColumns.includes(column);
    if (selected && visibleColumns.length === 1) return;
    onVisibleColumnsChange(
      selected
        ? visibleColumns.filter((key) => key !== column)
        : EXPLORER_COLUMNS.map((item) => item.key).filter(
            (key) => visibleColumns.includes(key) || key === column,
          ),
    );
  }

  return (
    <div
      className="saved-views-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="saved-views-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="saved-views-heading"
      >
        <header className="saved-views-header">
          <div>
            <div className="saved-views-eyebrow">KAS OPERASIONAL DEE</div>
            <h2 id="saved-views-heading">
              <BookmarkCheck size={22} /> Saved Views
            </h2>
            <p>Simpan tampilan dan gunakan lagi tanpa menyalin data transaksi.</p>
          </div>
          <button
            type="button"
            aria-label="Tutup Saved Views"
            className="saved-views-close"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <div className="saved-views-body">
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
          <section className="saved-views-section">
            <h3>Kolom pada tampilan sekarang</h3>
            <p>Pilih kolom yang ingin ditampilkan. Minimal satu kolom harus aktif.</p>
            <div className="saved-views-columns">
              {EXPLORER_COLUMNS.map((column) => (
                <label key={column.key}>
                  <input
                    type="checkbox"
                    checked={visibleColumns.includes(column.key)}
                    disabled={
                      busy || (visibleColumns.length === 1 && visibleColumns.includes(column.key))
                    }
                    onChange={() => toggleColumn(column.key)}
                  />
                  {column.label}
                </label>
              ))}
            </div>
          </section>
          <section className="saved-views-section">
            <h3>Simpan tampilan sekarang</h3>
            <p>
              Filter, pencarian, mode Tabel/Grafik/Pivot, pengelompokan, metrik, dan kolom akan
              tersimpan. Bukan snapshot data.
            </p>
            <form className="saved-views-create" onSubmit={handleCreate}>
              <label>
                Nama tampilan
                <input
                  value={name}
                  maxLength={160}
                  required
                  placeholder="Contoh: Laporan Marketing April"
                  onChange={(event) => setName(event.target.value)}
                  disabled={busy}
                />
              </label>
              <label>
                Deskripsi (opsional)
                <input
                  value={description}
                  maxLength={1000}
                  placeholder="Untuk pemantauan rutin"
                  onChange={(event) => setDescription(event.target.value)}
                  disabled={busy}
                />
              </label>
              <button type="submit" className="btn btn-sm btn-kop" disabled={busy || !name.trim()}>
                <Plus size={16} /> Simpan View Baru
              </button>
            </form>
          </section>
          <section className="saved-views-section">
            <div className="saved-views-list-head">
              <div>
                <h3>Tampilan tersimpan</h3>
                <p>{views.length} Saved View</p>
              </div>
              <button
                type="button"
                title="Muat ulang Saved Views"
                onClick={() => viewsQuery.refetch()}
                disabled={busy || viewsQuery.isFetching}
              >
                <RefreshCw size={17} />
              </button>
            </div>
            {viewsQuery.isLoading && <div className="saved-views-empty">Memuat Saved Views...</div>}
            {viewsQuery.isError && (
              <div className="alert alert-warning small">
                Gagal memuat: {getApiErrorMessage(viewsQuery.error)}
              </div>
            )}
            {!viewsQuery.isLoading && !viewsQuery.isError && views.length === 0 && (
              <div className="saved-views-empty">
                Belum ada Saved View. Simpan konfigurasi pertama melalui formulir di atas.
              </div>
            )}
            {views.map((view) => (
              <article className="saved-view-card" key={view.id}>
                {renaming === view.id ? (
                  <form
                    onSubmit={(event) => handleRename(event, view)}
                    className="saved-view-rename"
                  >
                    <input
                      aria-label="Nama Saved View"
                      required
                      maxLength={160}
                      value={renameName}
                      onChange={(event) => setRenameName(event.target.value)}
                      disabled={busy}
                    />
                    <input
                      aria-label="Deskripsi Saved View"
                      maxLength={1000}
                      value={renameDescription}
                      onChange={(event) => setRenameDescription(event.target.value)}
                      disabled={busy}
                    />
                    <div className="saved-view-actions">
                      <button className="btn btn-sm btn-kop" disabled={busy || !renameName.trim()}>
                        <Check size={14} /> Simpan Nama
                      </button>
                      <button
                        className="btn btn-sm btn-outline-secondary"
                        type="button"
                        onClick={() => setRenaming(null)}
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="saved-view-card-top">
                      <strong>{view.name}</strong>
                      <span>v{view.version}</span>
                    </div>
                    {view.description && <p>{view.description}</p>}
                    <span className="saved-view-info">
                      Live View ·{" "}
                      {view.view_config?.mode === "chart"
                        ? "Grafik"
                        : view.view_config?.mode === "pivot"
                          ? "Pivot"
                          : "Tabel"}{" "}
                      · {view.view_config?.columns?.length || 0} kolom ·{" "}
                      {view.view_config?.sort_order === "asc" ? "A–Z" : "Z–A"}
                    </span>
                    <div className="saved-view-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-kop"
                        disabled={busy}
                        onClick={() => {
                          onApply(view.view_config, view.name);
                          onClose();
                        }}
                      >
                        <BookmarkCheck size={14} /> Terapkan
                      </button>
                      {onShare && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          disabled={busy}
                          onClick={() => onShare(view.id)}
                        >
                          <Share2 size={14} /> Bagikan
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        disabled={busy}
                        onClick={() =>
                          perform(
                            () =>
                              updateSavedView(view.id, {
                                expected_version: view.version,
                                view_config: currentConfig(),
                              }),
                            "Konfigurasi Saved View berhasil diperbarui.",
                          )
                        }
                        title="Ganti konfigurasi tersimpan dengan tampilan sekarang"
                      >
                        <Save size={14} /> Perbarui
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        disabled={busy}
                        onClick={() => {
                          setRenaming(view.id);
                          setRenameName(view.name);
                          setRenameDescription(view.description || "");
                          setDeleting(null);
                        }}
                      >
                        <Pencil size={14} /> Nama
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        disabled={busy}
                        onClick={() => {
                          setDeleting(view.id);
                          setRenaming(null);
                        }}
                      >
                        <Trash2 size={14} /> Hapus
                      </button>
                    </div>
                    {deleting === view.id && (
                      <div className="saved-view-confirm">
                        <span>Hapus Saved View ini? Data transaksi tidak akan terhapus.</span>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          disabled={busy}
                          onClick={async () => {
                            if (
                              await perform(
                                () => deleteSavedView(view.id, view.version),
                                "Saved View dihapus.",
                              )
                            )
                              setDeleting(null);
                          }}
                        >
                          Ya, Hapus
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => setDeleting(null)}
                          disabled={busy}
                        >
                          Batal
                        </button>
                      </div>
                    )}
                  </>
                )}
              </article>
            ))}
          </section>
        </div>
      </section>
    </div>
  );
}
