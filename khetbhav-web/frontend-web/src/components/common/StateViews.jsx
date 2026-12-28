export function LoadingState({ message = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-gutter-sm py-gutter-xl text-light-on-surface-variant">
      <span
        className="material-symbols-outlined animate-spin"
        style={{ fontSize: '28px' }}
        aria-hidden="true"
      >
        progress_activity
      </span>
      <p className="font-body text-body-md">{message}</p>
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry, retryLabel = 'Retry' }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-gutter-sm py-gutter-xl px-gutter-base text-center bg-light-error-container/40 border border-light-error/30 rounded-md"
    >
      <span
        className="material-symbols-outlined text-light-error"
        style={{ fontSize: '28px' }}
        aria-hidden="true"
      >
        error
      </span>
      <h3 className="font-headline text-headline-sm text-light-on-surface">{title}</h3>
      {message && <p className="font-body text-body-md text-light-on-surface-variant">{message}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-gutter-sm px-gutter-base py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title = 'Nothing here yet', message, icon = 'inbox', action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-gutter-sm py-gutter-xl px-gutter-base text-center bg-light-surface-container border border-dashed border-light-outline-variant rounded-md">
      <span
        className="material-symbols-outlined text-light-on-surface-variant"
        style={{ fontSize: '28px' }}
        aria-hidden="true"
      >
        {icon}
      </span>
      <h3 className="font-headline text-headline-sm text-light-on-surface">{title}</h3>
      {message && <p className="font-body text-body-md text-light-on-surface-variant">{message}</p>}
      {action}
    </div>
  );
}
