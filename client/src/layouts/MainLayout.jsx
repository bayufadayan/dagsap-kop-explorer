import PropTypes from "prop-types";
import { UserRound } from "lucide-react";

import "./MainLayout.css";

function MainLayout({ children, headerTitle = null, toolbar = null }) {
  return (
    <div className="main-layout">
      <header className="main-layout__header">
        {toolbar}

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
  children: PropTypes.node.isRequired,
  headerTitle: PropTypes.string,
  toolbar: PropTypes.node,
};

export default MainLayout;
