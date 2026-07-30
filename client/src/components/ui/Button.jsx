import PropTypes from "prop-types";

import "./Button.css";

function Button({ children, icon: Icon, ...props }) {
  return (
    <button className="button button--primary" type="button" {...props}>
      {Icon && <Icon aria-hidden="true" size={18} strokeWidth={1.9} />}
      <span>{children}</span>
    </button>
  );
}

Button.propTypes = {
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
  disabled: PropTypes.bool,
  icon: PropTypes.elementType,
  onClick: PropTypes.func,
  type: PropTypes.oneOf(["button", "submit", "reset"]),
};

export default Button;
