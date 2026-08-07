function PanelButton({
  children,
  disabled = false,
  icon: Icon = null,
  onClick,
  variant = "primary",
}) {
  return (
    <button
      className={`app-toolbar-panel__button app-toolbar-panel__button--${variant}`}
      type="button"
      disabled={disabled}
      onClick={onClick}
    >
      {Icon && <Icon aria-hidden="true" size={20} strokeWidth={1.8} />}
      <span>{children}</span>
    </button>
  );
}

export default PanelButton;
