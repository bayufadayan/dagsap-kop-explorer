import '../access/AccessPage.css';
import './ImportHistoryPage.css';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronLeft, ChevronRight, FileSpreadsheet, RotateCcw, Search } from 'lucide-react';
import { useState } from 'react';

import { getImportHistory } from './api/importsApi.js';

export default function ImportHistoryPage({ onClose }) {
  const [page, setPage] = useState(1);
  const [draftFilters, setDraftFilters] = useState({
    search: '',
    asal_kop: '',
    period: '',
    status: 'all',
  });
  const [filters, setFilters] = useState({
    search: '',
    asal_kop: '',
    period: '',
    status: 'all',
  });
  const limit = 50;
  const statusLabels = {
    processing: 'Diproses',
    review: 'Perlu review',
    committed: 'Selesai',
    failed: 'Gagal',
    cancelled: 'Dibatalkan',
    partially_rolled_back: 'Rollback sebagian',
    rolled_back: 'Rollback',
  };
  const query = useQuery({
    queryKey: ['import-history', page, filters],
    queryFn: () => getImportHistory({ page, limit, ...filters }),
  });
  const rows = query.data?.rows || [];
  const pagination = query.data?.pagination;
  const hasAppliedFilters = Boolean(
    filters.search || filters.asal_kop || filters.period || filters.status !== 'all'
  );
  const hasFilters =
    hasAppliedFilters ||
    Boolean(
      draftFilters.search ||
        draftFilters.asal_kop ||
        draftFilters.period ||
        draftFilters.status !== 'all'
    );

  function applyFilters(event) {
    event.preventDefault();
    setFilters({
      search: draftFilters.search.trim(),
      asal_kop: draftFilters.asal_kop.trim(),
      period: draftFilters.period,
      status: draftFilters.status,
    });
    setPage(1);
  }

  function resetFilters() {
    const emptyFilters = { search: '', asal_kop: '', period: '', status: 'all' };
    setDraftFilters(emptyFilters);
    setFilters(emptyFilters);
    setPage(1);
  }

  return (
    <section className="access-page-content import-history-page">
      <button type="button" className="access-back" onClick={onClose}>
        <ArrowLeft size={17} /> Kembali ke transaksi
      </button>
      <header className="access-heading">
        <div>
          <span className="access-eyebrow">
            <FileSpreadsheet size={16} /> Log data import Excel
          </span>
          <h1>Riwayat Upload</h1>
          <p>Catatan file Excel, pengunggah, dan status pemrosesan.</p>
        </div>
      </header>
      <section className="access-surface import-history-surface" aria-label="Daftar riwayat upload">
        <div className="access-section-heading import-history-heading">
          <div>
            <h2>Aktivitas upload</h2>
            <p>{pagination ? `${pagination.total} batch` : 'Riwayat batch import'}</p>
          </div>
        </div>
        <form className="import-history-filters" onSubmit={applyFilters}>
          <label className="import-history-search">
            <span>Cari file atau pengunggah</span>
            <span className="import-history-search-input">
              <Search size={16} aria-hidden="true" />
              <input
                className="form-control"
                type="search"
                maxLength={150}
                placeholder="Nama file atau akun..."
                value={draftFilters.search}
                onChange={(event) =>
                  setDraftFilters((current) => ({ ...current, search: event.target.value }))
                }
              />
            </span>
          </label>
          <label className="import-history-control">
            <span>Asal KOP (persis)</span>
            <input
              className="form-control"
              type="search"
              maxLength={150}
              placeholder="Contoh: Jember"
              value={draftFilters.asal_kop}
              onChange={(event) =>
                setDraftFilters((current) => ({ ...current, asal_kop: event.target.value }))
              }
            />
          </label>
          <label className="import-history-control">
            <span>Periode</span>
            <input
              className="form-control"
              type="month"
              value={draftFilters.period}
              onChange={(event) =>
                setDraftFilters((current) => ({ ...current, period: event.target.value }))
              }
            />
          </label>
          <label className="import-history-control">
            <span>Status</span>
            <select
              className="form-select"
              value={draftFilters.status}
              onChange={(event) =>
                setDraftFilters((current) => ({ ...current, status: event.target.value }))
              }
            >
              <option value="all">Semua status</option>
              {Object.entries(statusLabels).map(([status, label]) => (
                <option key={status} value={status}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-outline-success import-history-search-button">
            Cari
          </button>
          {hasFilters && (
            <button
              type="button"
              className="btn btn-link import-history-reset"
              onClick={resetFilters}
            >
              <RotateCcw size={15} /> Reset
            </button>
          )}
        </form>
        {query.isLoading ? (
          <p className="access-empty import-history-empty" role="status" aria-live="polite">
            Memuat riwayat upload...
          </p>
        ) : query.isError ? (
          <div className="p-4" role="alert">
            <p>Riwayat upload gagal dimuat.</p>
            <button
              type="button"
              className="btn btn-sm btn-outline-success"
              onClick={() => query.refetch()}
            >
              Coba lagi
            </button>
          </div>
        ) : rows.length ? (
          <>
            <div className="access-table-wrap">
              <table className="access-table import-history-table">
                <thead>
                  <tr>
                    <th scope="col">Waktu proses</th>
                    <th scope="col">Pengunggah</th>
                    <th scope="col">Asal KOP</th>
                    <th scope="col">Periode laporan</th>
                    <th scope="col">Nama file Excel</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((batch) => (
                    <tr key={batch.id}>
                      <td>
                        <time className="import-history-time" dateTime={batch.created_at}>
                          {new Date(batch.created_at).toLocaleString('id-ID', {
                            timeZone: 'Asia/Jakarta',
                            dateStyle: 'short',
                            timeStyle: 'medium',
                            hourCycle: 'h23',
                          })}
                        </time>
                      </td>
                      <td>{batch.actor}</td>
                      <td>{batch.asal_kop || '—'}</td>
                      <td>
                        {batch.report_year && batch.report_month
                          ? new Intl.DateTimeFormat('id-ID', {
                              month: 'short',
                              year: 'numeric',
                              timeZone: 'Asia/Jakarta',
                            }).format(
                              new Date(Date.UTC(batch.report_year, batch.report_month - 1, 1))
                            )
                          : '—'}
                      </td>
                      <td className="import-history-filename" title={batch.filename}>
                        {batch.filename}
                      </td>
                      <td>
                        <span
                          className={`import-history-status import-history-status--${batch.status}`}
                        >
                          <span className="import-history-status-dot" aria-hidden="true" />
                          {statusLabels[batch.status] || batch.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 p-3">
              <span className="small text-secondary">
                Halaman {page} dari {Math.max(pagination?.total_pages || 0, 1)}
              </span>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-success"
                  aria-label="Halaman sebelumnya"
                  disabled={page <= 1 || query.isFetching}
                  onClick={() => setPage((current) => current - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-success"
                  aria-label="Halaman berikutnya"
                  disabled={page >= (pagination?.total_pages || 0) || query.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        ) : (
          <p className="access-empty import-history-empty" role="status">
            {hasAppliedFilters
              ? 'Tidak ada upload yang cocok dengan filter ini.'
              : 'Belum ada riwayat upload.'}
          </p>
        )}
      </section>
    </section>
  );
}
