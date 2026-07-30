import PropTypes from "prop-types";
import { UserRound } from "lucide-react";

import AppToolbar from "./AppToolbar";
import "./MainLayout.css";

function MainLayout({
  activeItem = null,
  children,
  onToolbarItemClick = null,
}) {
  return (
    <div className="main-layout">
      <header className="main-layout__header">
        {onToolbarItemClick && (
          <AppToolbar
            activeItem={activeItem}
            onItemClick={onToolbarItemClick}
          />
        )}

        <button
          className="profile-button"
          type="button"
          aria-label="Buka profil"
          title="Profil"
        >
          <UserRound aria-hidden="true" size={18} strokeWidth={1.8} />
        </button>
      </header>

      <main className="main-layout__content">{children}</main>
    </div>
  );
}

MainLayout.propTypes = {
  activeItem: PropTypes.string,
  children: PropTypes.node.isRequired,
  onToolbarItemClick: PropTypes.func,
};

export default MainLayout;
