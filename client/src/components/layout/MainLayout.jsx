import { UserRound } from "lucide-react";

import AppToolbar from "./AppToolbar";
import "./MainLayout.css";

function MainLayout({ children }) {
  return (
    <div className="main-layout">
      <header className="main-layout__header">
        <AppToolbar />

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

export default MainLayout;
