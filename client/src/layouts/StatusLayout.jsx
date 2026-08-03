import PropTypes from "prop-types";
import { ArrowLeft, House } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import MainLayout from "./MainLayout";
import "./StatusLayout.css";

function StatusPage({
  actionLabel = null,
  code = null,
  description,
  eyebrow,
  icon: Icon,
  isLoading = false,
  onAction = null,
  showBackAction = false,
  title,
  tone = "green",
}) {
  const navigate = useNavigate();

  return (
    <MainLayout>
      <section
        className={`status-page status-page--${tone}`}
        aria-labelledby="status-page-title"
        aria-live={isLoading ? "polite" : undefined}
      >
        <div className="status-page__glow" aria-hidden="true" />

        <div className="status-page__content">
          <div className="status-page__visual" aria-hidden="true">
            <span className="status-page__orbit" />
            <span className="status-page__icon-shell">
              {isLoading ? (
                <span className="status-page__spinner" />
              ) : (
                <Icon size={34} strokeWidth={1.65} />
              )}
            </span>
          </div>

          <p className="status-page__eyebrow">
            {code && <span>{code}</span>}
            {eyebrow}
          </p>

          <h1 className="status-page__title" id="status-page-title">
            {title}
          </h1>

          <p className="status-page__description">{description}</p>

          {(actionLabel || showBackAction) && (
            <div className="status-page__actions">
              {actionLabel &&
                (onAction ? (
                  <button
                    className="status-page__button status-page__button--primary"
                    type="button"
                    onClick={onAction}
                  >
                    {actionLabel}
                  </button>
                ) : (
                  <Link className="status-page__button status-page__button--primary" to="/">
                    <House aria-hidden="true" size={17} strokeWidth={1.9} />
                    {actionLabel}
                  </Link>
                ))}

              {showBackAction && (
                <button
                  className="status-page__button status-page__button--secondary"
                  type="button"
                  onClick={() => navigate(-1)}
                >
                  <ArrowLeft aria-hidden="true" size={17} strokeWidth={1.9} />
                  Kembali
                </button>
              )}
            </div>
          )}
        </div>

        <p className="status-page__brand" aria-label="KOP Explorer">
          <span>KOP</span> Explorer
        </p>
      </section>
    </MainLayout>
  );
}

StatusPage.propTypes = {
  actionLabel: PropTypes.string,
  code: PropTypes.string,
  description: PropTypes.string.isRequired,
  eyebrow: PropTypes.string.isRequired,
  icon: PropTypes.elementType.isRequired,
  isLoading: PropTypes.bool,
  onAction: PropTypes.func,
  showBackAction: PropTypes.bool,
  title: PropTypes.string.isRequired,
  tone: PropTypes.oneOf(["green", "amber", "red", "blue"]),
};

export default StatusPage;
