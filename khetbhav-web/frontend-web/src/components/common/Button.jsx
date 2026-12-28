const VARIANTS = {
  primary:
    'bg-light-primary text-light-on-primary hover:bg-light-on-secondary-container border border-transparent',
  secondary:
    'bg-light-surface-container text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low',
  danger: 'bg-light-error text-light-on-error border border-transparent hover:opacity-90',
  ghost:
    'bg-transparent text-light-primary border border-transparent hover:bg-light-surface-container-low',
};

const SIZES = {
  sm: 'px-gutter-md py-1.5 text-label-md',
  md: 'px-gutter-base py-2 text-label-lg',
};

/**
 * Design-system button. Renders an anchor when `href` is provided so router
 * links and external links share the same styling.
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  type = 'button',
  className = '',
  ...rest
}) {
  const classes = `inline-flex items-center justify-center gap-gutter-sm rounded font-label transition-colors duration-state-change cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
    VARIANTS[variant] || VARIANTS.primary
  } ${SIZES[size] || SIZES.md} ${className}`;

  const iconNode = icon ? (
    <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
      {icon}
    </span>
  ) : null;

  return (
    <button type={type} className={classes} {...rest}>
      {iconPosition === 'left' && iconNode}
      {children}
      {iconPosition === 'right' && iconNode}
    </button>
  );
}
