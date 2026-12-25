export default function StatCard({
  label,
  value,
  valueClass = 'text-light-on-surface',
  icon,
  iconBgClass,
  badgeText,
  subtext,
}) {
  return (
    <article className="h-full bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
      <header className="flex items-start justify-between gap-gutter-sm">
        <div>
          <p className="font-body text-body-sm text-light-on-surface-variant">{label}</p>
          <p className={`font-headline text-headline-lg tabular-nums mt-1 ${valueClass}`}>
            {value}
          </p>
        </div>
        <span
          className={`inline-flex items-center justify-center w-10 h-10 rounded shrink-0 ${iconBgClass}`}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
            {icon}
          </span>
        </span>
      </header>

      <div className="flex items-center gap-gutter-sm">
        {badgeText && (
          <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container whitespace-nowrap">
            <span className="font-label text-label-sm tabular-nums">{badgeText}</span>
          </span>
        )}
        <span className="font-body text-body-sm text-light-on-surface-variant">{subtext}</span>
      </div>
    </article>
  );
}
