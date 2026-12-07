import './AccessPage.css';
import './SessionLogPage.css';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronLeft, ChevronRight, History, RotateCcw, Search } from 'lucide-react';
import { useState } from 'react';

import { getSessionEvents } from './sessionLogApi.js';

export default function SessionLogPage({ onClose }) {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [event, setEvent] = useState('all');
  const [range, setRange] = useState('all');
  const limit = 50;
  const eventLabels = {
    'auth.login': 'Masuk',
    'auth.lock': 'Layar terkunci',
    'auth.logout': 'Keluar',
  };
  const query = useQuery({
    queryKey: ['session-events', page, search, event, range],
    queryFn: () => getSessionEvents({ page, limit, search, event, range }),
  });
  const rows = query.data?.rows || [];
  const pagination = query.data?.pagination;
  const hasFilters = Boolean(searchInput.trim() || search || event !== 'all' || range !== 'all');
  const hasAppliedFilters = Boolean(search || event !== 'all' || range !== 'all');

  function applySearch(formEvent) {
    formEvent.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  function resetFilters() {
    setSearchInput('');
    setSearch('');
    setEvent('all');
    setRange('all');
    setPage(1);
  }

  return (
    <section className="access-page-content">
      <button type="button" className="access-back" onClick={onClose}>
        <ArrowLeft size={17} /> Kembali ke transaksi
      </button>
      <header className="access-heading">
        <div>
          <span className="access-eyebrow">
            <History size={16} /> Riwayat akses akun
          </span>
          <h1>Riwayat Sesi</h1>
          <p>Catatan login, layar terkunci, dan logout akun.</p>
        </div>
      </header>
      <section className="access-surface session-log-surface" aria-label="Daftar riwayat sesi">
        <div className="access-section-heading session-log-heading">
          <h2>Aktivitas sesi</h2>
          <p>{pagination ? `${pagination.total} kejadian` : 'Catatan akses akun'}</p>
        </div>
        <form className="session-log-filters" onSubmit={applySearch}>
          <label className="session-log-search">
            <Search size={16} aria-hidden="true" />
            <input
              className="form-control"
              type="search"
              maxLength={150}
              aria-label="Cari nama akun"
              placeholder="Cari nama akun..."
              value={searchInput}
              onChange={(formEvent) => setSearchInput(formEvent.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-outline-success session-log-search-button">
            Cari
          </button>
          <label className="session-log-control">
            <span>Aktivitas</span>
            <select
              className="form-select"
              value={event}
              onChange={(formEvent) => {
                setEvent(formEvent.target.value);
                setPage(1);
              }}
            >
              <option value="all">Semua aktivitas</option>
              <option value="auth.login">Masuk</option>
              <option value="auth.lock">Layar terkunci</option>
              <option value="auth.logout">Keluar</option>
            </select>
          </label>
          <label className="session-log-control">
            <span>Waktu</span>
            <select
              className="form-select"
              value={range}
              onChange={(formEvent) => {
                setRange(formEvent.target.value);
                setPage(1);
              }}
            >
              <option value="all">Semua waktu</option>
              <option value="today">Hari ini</option>
              <option value="7d">7 hari terakhir</option>
              <option value="30d">30 hari terakhir</option>
            </select>
          </label>
          {hasFilters && (
            <button
              type="button"
              className="btn btn-link session-log-reset"
              onClick={resetFilters}
            >
              <RotateCcw size={15} /> Reset
            </button>
          )}
        </form>
        {query.isLoading ? (
          <p className="access-empty session-log-empty" role="status" aria-live="polite">
            Memuat riwayat sesi...
          </p>
        ) : query.isError ? (
          <div className="p-4" role="alert">
            <p>Riwayat sesi gagal dimuat.</p>
            <button type="button" className="btn btn-sm btn-outline-success" onClick={() => query.refetch()}>
              Coba lagi
            </button>
          </div>
        ) : rows.length ? (
          <>
            <div className="access-table-wrap">
              <table className="access-table session-log-table">
                <thead>
                  <tr>
                    <th scope="col">Waktu</th>
                    <th scope="col">Aktivitas</th>
                    <th scope="col">Akun</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((event) => (
                    <tr key={event.id}>
                      <td>
                        <time className="session-log-time" dateTime={event.created_at}>
                          {new Date(event.created_at).toLocaleString('id-ID', {
                          timeZone: 'Asia/Jakarta',
                            dateStyle: 'short',
                            timeStyle: 'medium',
                            hourCycle: 'h23',
                          })}
                        </time>
                      </td>
                      <td>
                        <span
                          className={`session-log-event session-log-event--${event.event_type.split('.').pop()}`}
                        >
                          <span className="session-log-dot" aria-hidden="true" />
                          {eventLabels[event.event_type] || 'Sesi'}
                        </span>
                      </td>
                      <td>{event.actor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 p-3">
              <span className="small text-secondary">
                Halaman {page} dari {pagination.total_pages}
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
                  disabled={page >= pagination.total_pages || query.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        ) : (
          <p className="access-empty session-log-empty" role="status">
            {hasAppliedFilters ? 'Tidak ada log yang cocok dengan filter ini.' : 'Belum ada riwayat sesi.'}
          </p>
        )}
      </section>
    </section>
  );
}
