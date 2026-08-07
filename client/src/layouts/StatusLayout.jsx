import { ArrowLeft, House } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import MainLayout from "./MainLayout";
import "./StatusLayout.css";

/**
 * @typedef {"green" | "amber" | "red" | "blue"} StatusTone
 * 
 * @param {{
 *   actionLabel?: string | null,
 *   code?: string | null,
 *   description: string,
 *   icon: import("react").ElementType,
 *   isLoading?: boolean,
 *   onAction?: (() => void) | null,
 *   showBackAction?: boolean,
 *   title: string,
 *   tone?: StatusTone
 * }} props
 */
export default function StatusLayout({
  actionLabel = null,
  code = null,
  description,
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
      </section>
    </MainLayout>
  );
}
