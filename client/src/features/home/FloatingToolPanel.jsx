import "./FloatingToolbar.css";

import { X } from "lucide-react";

export default function FloatingToolPanel({
  id,
  label,
  wide = false,
  closeOnAction = false,
  children,
}) {
  return (
    <section
      id={id}
      popover="auto"
      className={`floating-tools-panel${wide ? " floating-tools-wide" : ""}`}
      aria-labelledby={`${id}-heading`}
      onClick={(event) => {
        if (closeOnAction && event.target.closest("button:not([disabled])"))
          event.currentTarget.hidePopover();
      }}
    >
      <header>
        <h2 id={`${id}-heading`}>{label}</h2>
        <button
          type="button"
          className="floating-panel-close"
          popoverTarget={id}
          popoverTargetAction="hide"
          aria-label={`Tutup ${label}`}
        >
          <X size={18} />
        </button>
      </header>
      {children}
    </section>
  );
}
