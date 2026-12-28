const VARIANTS = {
  success: 'bg-light-primary-container text-light-on-primary-container',
  warning: 'bg-light-warning-container text-light-on-warning-container',
  error: 'bg-light-error-container text-light-on-error-container',
  neutral: 'bg-light-surface-container-low text-light-on-surface-variant',
};

export default function Badge({ children, variant = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full shrink-0 font-label text-label-sm ${
        VARIANTS[variant] || VARIANTS.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
