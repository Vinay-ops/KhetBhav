import Badge from '../common/Badge';
import { useTranslation } from '../../context/SettingsContext';
import { CULTIVATION_STATUSES } from '../../constants/app';
import { formatArea, formatCurrency, formatDate } from '../../utils/format';

/** Crop card used on the My Crops grid, with edit / details / delete actions. */
export default function CropGridCard({ crop, financials, onView, onEdit, onDelete }) {
  const { t } = useTranslation();

  const statusMeta =
    CULTIVATION_STATUSES.find((status) => status.id === crop.cultivationStatus) ||
    CULTIVATION_STATUSES[0];
  const net = financials?.net ?? 0;
  const netClass = net < 0 ? 'text-light-error' : 'text-light-primary';

  return (
    <article className="h-full bg-light-surface-container border border-light-outline-variant rounded-md overflow-hidden shadow-sm flex flex-col justify-between">
      <div>
        <div className="h-40 w-full overflow-hidden bg-light-surface-container-low">
          {crop.imageUrl ? (
            <img src={crop.imageUrl} alt={crop.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span
                className="material-symbols-outlined text-light-on-surface-variant"
                style={{ fontSize: '32px' }}
                aria-hidden="true"
              >
                eco
              </span>
            </div>
          )}
        </div>

        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div>
              <h3 className="font-headline text-headline-sm text-light-on-surface">{crop.name}</h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {crop.variety || t('crops.variety')} · {formatArea(crop.areaAcres)} {t('common.acres')}
              </p>
            </div>
            <Badge variant={statusMeta.variant}>{t(statusMeta.labelKey)}</Badge>
          </header>

          <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant text-body-sm">
            <div>
              <p className="text-light-on-surface-variant">{t('crops.season')}</p>
              <p className="font-label text-label-md text-light-on-surface">{t(`season.${crop.season}`)}</p>
            </div>
            <div>
              <p className="text-light-on-surface-variant">{t('crops.sowingDate')}</p>
              <p className="font-label text-label-md text-light-on-surface tabular-nums">
                {formatDate(crop.sowingDate)}
              </p>
            </div>
            <div>
              <p className="text-light-on-surface-variant">{t('crops.expenses')}</p>
              <p className="font-label text-label-md text-light-error tabular-nums">
                {formatCurrency(financials?.expenses ?? 0)}
              </p>
            </div>
            <div>
              <p className="text-light-on-surface-variant">{t('crops.net')}</p>
              <p className={`font-label text-label-md tabular-nums ${netClass}`}>
                {net < 0 ? '−' : ''}
                {formatCurrency(Math.abs(net))}
              </p>
            </div>
          </div>
        </div>
      </div>

      <footer className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => onEdit?.(crop)}
            aria-label={`${t('common.edit')} ${crop.name}`}
            className="p-gutter-xs rounded text-light-on-surface-variant hover:text-light-primary cursor-pointer"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
              edit
            </span>
          </button>
          <button
            type="button"
            onClick={() => onDelete?.(crop)}
            aria-label={`${t('common.delete')} ${crop.name}`}
            className="p-gutter-xs rounded text-light-on-surface-variant hover:text-light-error cursor-pointer"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
              delete
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onView?.(crop)}
          className="inline-flex items-center gap-gutter-xs text-light-primary hover:text-light-on-secondary-container font-label text-label-lg transition-colors duration-state-change cursor-pointer"
        >
          <span>{t('crops.cropDetails')}</span>
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
            arrow_forward
          </span>
        </button>
      </footer>
    </article>
  );
}
