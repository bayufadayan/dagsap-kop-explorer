import { runUiAction } from "../../../utils/importValidationUtils";

function ModalButton({
  children,
  disabled = false,
  icon: Icon = null,
  onClick,
  variant = "primary",
}) {
  return (
    <button
      className={`import-modal__button import-modal__button--${variant}`}
      type="button"
      disabled={disabled}
      onClick={() => runUiAction(onClick)}
    >
      {Icon && <Icon aria-hidden="true" size={17} strokeWidth={1.9} />}
      <span>{children}</span>
    </button>
  );
}

export default ModalButton;
