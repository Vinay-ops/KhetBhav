export default function PageHeader({ title, subtitle, children }) {
  return (
    <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-base">
      <div>
        <h2 className="font-headline text-headline-lg text-light-on-surface">{title}</h2>
        {subtitle && (
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">{subtitle}</p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-gutter-sm">{children}</div>}
    </section>
  );
}
