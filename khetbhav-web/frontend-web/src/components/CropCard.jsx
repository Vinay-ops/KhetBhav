export default function CropCard({ crop }) {
  const badgeClasses =
    crop.statusVariant === 'success'
      ? 'bg-light-primary-container text-light-on-primary-container'
      : 'bg-light-warning-container text-light-on-warning-container';

  return (
    <article className="h-full bg-light-surface-container border border-light-outline-variant rounded-md overflow-hidden shadow-sm flex flex-col justify-between">
      <div>
        <div className="h-40 w-full overflow-hidden bg-light-surface-container-low">
          <img src={crop.imageUrl} alt={crop.imageAlt} className="w-full h-full object-cover" />
        </div>
        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div>
              <h4 className="font-headline text-headline-sm text-light-on-surface">{crop.name}</h4>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {crop.seasonArea}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full shrink-0 ${badgeClasses}`}
            >
              <span className="font-label text-label-sm">{crop.status}</span>
            </span>
          </header>

          <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <div className="flex items-center justify-between">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Total Expenses
              </span>
              <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                {crop.expenses}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Current Status
              </span>
              <span className={`font-label text-label-lg tabular-nums ${crop.currentStatusClass}`}>
                {crop.currentStatus}
              </span>
            </div>
          </div>
        </div>
      </div>

      <footer className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-end">
        <button
          type="button"
          className="inline-flex items-center gap-gutter-xs text-light-primary hover:text-light-on-secondary-container font-label text-label-lg transition-colors duration-state-change cursor-pointer"
        >
          <span>View Details</span>
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
            arrow_forward
          </span>
        </button>
      </footer>
    </article>
  );
}
