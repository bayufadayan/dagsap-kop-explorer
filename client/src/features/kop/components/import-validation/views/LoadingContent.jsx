import FileBadge from "../components/FileBadge";

function LoadingContent() {
  return (
    <div className="import-modal__body import-modal__body--loading">
      <FileBadge />
      <div className="import-modal__loading-heading">
        <h2 id="import-modal-title">Pratinjau File Excel</h2>
        <p className="import-modal__loading-status">
          <span className="import-modal__spinner" aria-hidden="true" />
          Mengunggah dan memeriksa struktur file
        </p>
        <p>Server sedang memeriksa sheet, posisi header, dan format kolom.</p>
      </div>
      <div className="import-skeleton" aria-label="Memuat pratinjau tabel">
        {Array.from({ length: 63 }, (_, index) => (
          <span
            className={index < 7 ? "import-skeleton__header" : ""}
            key={index}
          >
            <i style={{ width: `${38 + ((index * 23) % 52)}%` }} />
          </span>
        ))}
      </div>
    </div>
  );
}

export default LoadingContent;
