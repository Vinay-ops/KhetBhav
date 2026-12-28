import { Link } from 'react-router-dom';
import { useTranslation } from '../context/SettingsContext';
import { formatCurrency } from '../utils/format';
import { computeMandiNetReturn } from '../utils/finance';
import { EmptyState } from './common/StateViews';
import { ROUTES } from '../routes/paths';

/** Dashboard snapshot of nearby mandi rates. Rates are demonstration data. */
export default function MandiSnapshot({ rates = [], limit = 4 }) {
  const { t } = useTranslation();
  const visibleRates = rates.slice(0, limit);

  return (
    <article className="xl:col-span-4 bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-base">
      <div className="flex flex-col gap-gutter-base">
        <header className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h3 className="font-headline text-headline-sm text-light-on-surface">
              {t('dashboard.mandiSnapshot')}
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              {t('dashboard.mandiSnapshotSubtitle')}
            </p>
          </div>
          <span className="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-light-warning-container text-light-on-warning-container shrink-0">
            <span className="font-label text-label-sm">{t('common.demoData')}</span>
          </span>
        </header>

        {visibleRates.length ? (
          <div className="divide-y divide-light-outline-variant">
            {visibleRates.map((item) => {
              const net = computeMandiNetReturn({
                modalPrice: item.modalPrice,
                transportCostPerQtl: item.transportCostPerQtl,
              });
              return (
                <div key={item.id} className="py-gutter-md flex items-center justify-between gap-gutter-sm">
                  <div>
                    <p className="font-title text-title-md text-light-on-surface">{item.commodity}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{item.mandi}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-label text-label-lg text-light-on-surface tabular-nums">
                      {formatCurrency(item.modalPrice)}
                      {t('common.perQtl')}
                    </p>
                    <p className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                      {t('mandi.estNetPerQtl')}: {formatCurrency(net)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState title={t('mandi.noRates')} icon="storefront" />
        )}
      </div>

      <footer className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between">
        <span className="font-label text-label-sm text-light-on-surface-variant">
          {t('dashboard.sampleRates')}
        </span>
        <Link
          to={ROUTES.mandi}
          className="inline-flex items-center gap-gutter-xs text-light-primary hover:text-light-on-secondary-container font-label text-label-lg transition-colors duration-state-change"
        >
          <span>{t('dashboard.viewAllMandis')}</span>
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </footer>
    </article>
  );
}
