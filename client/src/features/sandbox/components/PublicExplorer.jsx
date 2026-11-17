import { useState } from "react";

import LoginModal from "../../auth/LoginModal";
import GuestReminderModal from "./GuestReminderModal";
import TemporaryExplorerModal from "./TemporaryExplorerModal";
import TemporaryExplorerPage from "./TemporaryExplorerPage";

const emptyData = { rows: [], warnings: [], fileName: "", sheetName: "" };

export default function PublicExplorer({
  data,
  onDataChange,
  user,
  onWorkspace,
  onAuthenticated,
  showReminder,
  onDismissReminder,
}) {
  const [showLogin, setShowLogin] = useState(false);
  const [showFilePicker, setShowFilePicker] = useState(false);

  return (
    <>
      <TemporaryExplorerPage
        key={data ? `${data.fileName}:${data.sheetName}` : "empty"}
        data={data || emptyData}
        accountName={user?.actorLabel}
        onBack={() => onDataChange(null)}
        onChangeFile={() => setShowFilePicker(true)}
        onLogin={user ? undefined : () => setShowLogin(true)}
        onWorkspace={user ? onWorkspace : undefined}
      />
      {showReminder && (
        <GuestReminderModal
          onContinue={onDismissReminder}
          onLogin={() => {
            onDismissReminder();
            setShowLogin(true);
          }}
        />
      )}
      {showFilePicker && (
        <TemporaryExplorerModal
          onClose={() => setShowFilePicker(false)}
          onView={(nextData) => {
            onDataChange(nextData);
            setShowFilePicker(false);
          }}
        />
      )}
      {showLogin && (
        <LoginModal
          onClose={() => setShowLogin(false)}
          onSuccess={() => {
            setShowLogin(false);
            onAuthenticated();
          }}
        />
      )}
    </>
  );
}
