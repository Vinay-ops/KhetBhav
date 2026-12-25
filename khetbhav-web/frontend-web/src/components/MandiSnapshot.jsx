import { MANDI_PRICES } from '../data/dashboardData';

export default function MandiSnapshot() {
  return (
    <article className="xl:col-span-4 bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-base">
      <div className="flex flex-col gap-gutter-base">
        <header className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h3 className="font-headline text-headline-sm text-light-on-surface">
              Mandi Price Snapshot
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Nearby APMC modal rates
            </p>
          </div>
          <span className="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-light-warning-container text-light-on-warning-container shrink-0">
            <span className="font-label text-label-sm">Demo Data</span>
          </span>
        </header>

        {/* Mandi List */}
        <div className="divide-y divide-light-outline-variant">
          {MANDI_PRICES.map((item) => (
            <div key={item.id} className="py-gutter-md flex items-center justify-between gap-gutter-sm">
              <div>
                <p className="font-title text-title-md text-light-on-surface">{item.crop}</p>
                <p className="font-body text-body-sm text-light-on-surface-variant">{item.mandi}</p>
              </div>
              <div className="text-right">
                <p className={`font-label text-label-lg tabular-nums ${item.priceClass}`}>
                  {item.price}
                </p>
                <p className="font-label text-label-sm text-light-on-surface-variant">{item.note}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <footer className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between">
        <span className="font-label text-label-sm text-light-on-surface-variant">
          Sample demonstration rates
        </span>
        <a
          href="#mandi-prices"
          className="inline-flex items-center gap-gutter-xs text-light-primary hover:text-light-on-secondary-container font-label text-label-lg transition-colors duration-state-change"
        >
          <span>View All Mandis</span>
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
            arrow_forward
          </span>
        </a>
      </footer>
    </article>
  );
}
