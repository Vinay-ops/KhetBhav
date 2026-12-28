export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  busy = false,
  tone = 'danger',
}) {
  if (!isOpen) return null;

  const confirmClass =
    tone === 'danger'
      ? 'bg-light-error text-light-on-error hover:opacity-90'
      : 'bg-light-primary text-light-on-primary hover:bg-light-on-secondary-container';

  return (
    <div
      className="fixed inset-0 z-[55] flex items-center justify-center p-gutter-base bg-light-on-surface/50"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-sm bg-light-surface-container border border-light-outline-variant rounded-md shadow-md p-gutter-lg flex flex-col gap-gutter-base"
      >
        <div className="flex flex-col gap-gutter-sm">
          <h3 className="font-headline text-headline-sm text-light-on-surface">{title}</h3>
          {message && (
            <p className="font-body text-body-md text-light-on-surface-variant">{message}</p>
          )}
        </div>

        <div className="flex items-center justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-gutter-base py-2 rounded border border-light-outline-variant bg-light-surface-container text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low cursor-pointer disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-gutter-base py-2 rounded font-label text-label-lg cursor-pointer disabled:opacity-60 ${confirmClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
