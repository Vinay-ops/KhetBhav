import { useEffect } from 'react';

const SIZE_CLASSES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
};

/**
 * Accessible modal shell matching the KhetBhav design system.
 * Handles Escape-to-close, backdrop click and body scroll locking.
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  size = 'md',
  labelledBy,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const titleId = labelledBy || (title ? 'modal-title' : undefined);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-base bg-light-on-surface/50"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
        className={`w-full ${SIZE_CLASSES[size] || SIZE_CLASSES.md} max-h-[90vh] overflow-y-auto bg-light-surface-container border border-light-outline-variant rounded-md shadow-md p-gutter-lg flex flex-col gap-gutter-base`}
      >
        {title && (
          <header className="flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
            <h3 id={titleId} className="font-headline text-headline-sm text-light-on-surface">
              {title}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="p-gutter-xs rounded text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
                close
              </span>
            </button>
          </header>
        )}

        <div className="flex flex-col gap-gutter-base">{children}</div>

        {footer && (
          <footer className="pt-gutter-sm flex items-center justify-end gap-gutter-sm">{footer}</footer>
        )}
      </div>
    </div>
  );
}
