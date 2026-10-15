import { AlertCircle, X } from "lucide-react";

function ModalShell({ children, error, isBusy, onClose, onRetry, wide }) {
  const wideClass = wide ? " import-modal__dialog--wide" : "";

  return (
    <div className="import-modal" role="presentation">
      <div className="import-modal__backdrop" aria-hidden="true" />
      <section
        className={`import-modal__dialog${wideClass}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-modal-title"
        aria-busy={isBusy}
      >
        <button
          className="import-modal__close"
          type="button"
          aria-label="Tutup validasi impor"
          disabled={isBusy}
          onClick={onClose}
        >
          <X aria-hidden="true" size={17} strokeWidth={1.8} />
        </button>
        {error && (
          <div className="import-modal__request-error" role="alert">
            <AlertCircle aria-hidden="true" size={17} />
            <span>{error}</span>
            {onRetry && (
              <button type="button" onClick={onRetry}>
                Coba lagi
              </button>
            )}
          </div>
        )}
        {children}
        {isBusy && <div className="import-modal__busy-bar" aria-hidden="true" />}
      </section>
    </div>
  );
}

export default ModalShell;
