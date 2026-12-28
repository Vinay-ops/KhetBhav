import { Link } from 'react-router-dom';
import { CULTIVATION_STATUSES } from '../constants/app';
import { useTranslation } from '../context/SettingsContext';
import { formatCurrency, formatArea } from '../utils/format';
import { profitVariant } from '../utils/finance';
import { ROUTES } from '../routes/paths';

const VARIANT_CLASSES = {
  success: 'bg-light-primary-container text-light-on-primary-container',
  warning: 'bg-light-warning-container text-light-on-warning-container',
  neutral: 'bg-light-surface-container-low text-light-on-surface-variant',
};

/** Compact active-crop card used on the dashboard. */
export default function CropCard({ crop, financials = { income: 0, expenses: 0, net: 0 }, onView }) {
  const { t } = useTranslation();

  const statusMeta =
    CULTIVATION_STATUSES.find((status) => status.id === crop.cultivationStatus) ||
    CULTIVATION_STATUSES[0];
  const badgeClass = VARIANT_CLASSES[statusMeta.variant] || VARIANT_CLASSES.neutral;
  const netVariant = profitVariant(financials.net);
  const netClass =
    netVariant === 'error'
      ? 'text-light-error'
      : netVariant === 'success'
        ? 'text-light-primary'
        : 'text-light-on-surface';

  return (
    <article className="h-full bg-light-surface-container border border-light-outline-variant rounded-md overflow-hidden shadow-sm flex flex-col justify-between">
      <div>
        <div className="h-40 w-full overflow-hidden bg-light-surface-container-low">
          {crop.imageUrl ? (
            <img src={crop.imageUrl} alt={crop.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="material-symbols-outlined text-light-on-surface-variant" style={{ fontSize: '32px' }} aria-hidden="true">
                eco
              </span>
            </div>
          )}
        </div>
        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div>
              <h4 className="font-headline text-headline-sm text-light-on-surface">{crop.name}</h4>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {t(`season.${crop.season}`)} · {formatArea(crop.areaAcres)} {t('common.acres')}
              </p>
            </div>
            <span className={`inline-flex items-center px-gutter-sm py-0.5 rounded-full shrink-0 ${badgeClass}`}>
              <span className="font-label text-label-sm">{t(statusMeta.labelKey)}</span>
            </span>
          </header>

          <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <div className="flex items-center justify-between">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {t('crops.expenses')}
              </span>
              <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                {formatCurrency(financials.expenses)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {t('common.netProfit')}
              </span>
              <span className={`font-label text-label-lg tabular-nums ${netClass}`}>
                {formatCurrency(financials.net)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <footer className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-end">
        <Link
          to={onView || ROUTES.crops}
          className="inline-flex items-center gap-gutter-xs text-light-primary hover:text-light-on-secondary-container font-label text-label-lg transition-colors duration-state-change"
        >
          <span>{t('common.viewDetails')}</span>
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </footer>
    </article>
  );
}
