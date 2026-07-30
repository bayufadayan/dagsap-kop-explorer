import "./Button.css";

function Button({ children, icon: Icon, ...props }) {
  return (
    <button className="button button--primary" type="button" {...props}>
      {Icon && <Icon aria-hidden="true" size={18} strokeWidth={1.9} />}
      <span>{children}</span>
    </button>
  );
}

export default Button;
