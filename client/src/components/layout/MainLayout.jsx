import PropTypes from "prop-types";
import { UserRound } from "lucide-react";

import AppToolbar from "./AppToolbar";
import "./MainLayout.css";

function MainLayout({
  activeItem = null,
  children,
  headerTitle = null,
  onImportExcel = null,
  onToolbarItemClick = null,
}) {
  return (
    <div className="main-layout">
      <header className="main-layout__header">
        {onToolbarItemClick && (
          <AppToolbar
            activeItem={activeItem}
            onImportExcel={onImportExcel}
            onItemClick={onToolbarItemClick}
          />
        )}

        <div className="main-layout__account">
          {headerTitle && (
            <span className="main-layout__title">{headerTitle}</span>
          )}

          <button
            className="profile-button"
            type="button"
            aria-label="Buka profil"
            title="Profil"
          >
            <UserRound aria-hidden="true" size={18} strokeWidth={1.8} />
          </button>
        </div>
      </header>

      <main className="main-layout__content">{children}</main>
    </div>
  );
}

MainLayout.propTypes = {
  activeItem: PropTypes.string,
  children: PropTypes.node.isRequired,
  headerTitle: PropTypes.string,
  onImportExcel: PropTypes.func,
  onToolbarItemClick: PropTypes.func,
};

export default MainLayout;
