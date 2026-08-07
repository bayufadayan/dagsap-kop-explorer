function ToolbarButton({ icon: Icon, isActive, label, onClick }) {
  const activeClass = isActive ? " app-toolbar__button--active" : "";

  return (
    <button
      className={`app-toolbar__button${activeClass}`}
      type="button"
      aria-label={label}
      aria-pressed={isActive}
      title={label}
      onClick={onClick}
    >
      <Icon aria-hidden="true" size={16} strokeWidth={1.7} />
    </button>
  );
}

export default ToolbarButton;
