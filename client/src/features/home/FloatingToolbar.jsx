import "./FloatingToolbar.css";

import { PanelLeftClose, PanelLeftOpen, UserRound, X } from "lucide-react";
import { useEffect, useId, useState } from "react";

export default function FloatingToolbar({
  tools,
  accountLabel = "Akun",
  accountName,
  onAccount,
  accountPanel,
}) {
  const prefix = useId();
  const [collapsed, setCollapsed] = useState(false);
  const [openTarget, setOpenTarget] = useState(null);

  useEffect(() => {
    function handleToggle(event) {
      if (!event.target.classList.contains("floating-tools-panel")) return;
      setOpenTarget((current) =>
        event.newState === "open" ? event.target.id : current === event.target.id ? null : current,
      );
    }
    document.addEventListener("toggle", handleToggle, true);
    return () => document.removeEventListener("toggle", handleToggle, true);
  }, []);

  return (
    <>
      <nav
        className={`floating-toolbar${accountName ? " floating-toolbar-with-name" : ""}`}
        aria-label="Alat eksplorasi"
      >
        <button
          type="button"
          className="floating-tool"
          title={collapsed ? "Buka alat" : "Ciutkan alat"}
          aria-label={collapsed ? "Buka alat" : "Ciutkan alat"}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
        </button>
        {!collapsed &&
          tools.map(
            ({ key, label, icon: Icon, panel, target, onClick, disabled, active, count }) => (
              <button
                key={key}
                type="button"
                className={`floating-tool${active || openTarget === (target || `${prefix}-${key}`) ? " active" : ""}`}
                aria-label={label}
                title={label}
                disabled={disabled}
                onClick={onClick}
                popoverTarget={target || (panel ? `${prefix}-${key}` : undefined)}
                aria-expanded={
                  panel || target ? openTarget === (target || `${prefix}-${key}`) : undefined
                }
              >
                <Icon size={19} />
                {count > 0 && <span className="floating-tool-count">{count}</span>}
              </button>
            ),
          )}
      </nav>
      {tools
        .filter((tool) => tool.panel)
        .map((tool) => (
          <section
            key={tool.key}
            id={`${prefix}-${tool.key}`}
            popover="auto"
            className={`floating-tools-panel${tool.wide ? " floating-tools-wide" : ""}`}
            aria-labelledby={`${prefix}-${tool.key}-heading`}
            onClick={(event) => {
              if (tool.closeOnAction && event.target.closest("button:not([disabled])"))
                event.currentTarget.hidePopover();
            }}
          >
            <header>
              <h2 id={`${prefix}-${tool.key}-heading`}>{tool.label}</h2>
              <button
                type="button"
                className="floating-panel-close"
                aria-label={`Tutup ${tool.label}`}
                popoverTarget={`${prefix}-${tool.key}`}
                popoverTargetAction="hide"
              >
                <X size={18} />
              </button>
            </header>
            {tool.panel}
          </section>
        ))}
      <div className={`floating-account-wrap${accountName ? " has-name" : ""}`}>
        {accountName && (
          <span className="floating-account-name" title={accountName}>
            {accountName}
          </span>
        )}
        <button
          type="button"
          className="floating-account floating-tool"
          title={accountLabel}
          aria-label={accountLabel}
          onClick={onAccount}
          popoverTarget={accountPanel ? `${prefix}-account` : undefined}
        >
          <UserRound size={19} />
        </button>
      </div>
      {accountPanel && (
        <section
          id={`${prefix}-account`}
          popover="auto"
          className="floating-tools-panel floating-account-panel"
          aria-label="Akun"
          onClick={(event) => {
            if (event.target.closest("button:not([disabled])")) event.currentTarget.hidePopover();
          }}
        >
          {accountPanel}
        </section>
      )}
    </>
  );
}
