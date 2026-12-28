import Modal from '../common/Modal';
import Button from '../common/Button';
import Badge from '../common/Badge';
import { useTranslation } from '../../context/SettingsContext';
import { CULTIVATION_STATUSES } from '../../constants/app';
import { computeCropFinancials } from '../../utils/finance';
import { formatArea, formatCurrency, formatDate } from '../../utils/format';

function DetailRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-gutter-sm py-gutter-xs">
      <span className="font-body text-body-sm text-light-on-surface-variant">{label}</span>
      <span className="font-label text-label-md text-light-on-surface text-right">{value}</span>
    </div>
  );
}

/** Read-only crop details with the crop's derived financial position. */
export default function CropDetailsModal({ isOpen, onClose, crop, transactions = [], onEdit, onDelete }) {
  const { t } = useTranslation();
  if (!isOpen || !crop) return null;

  const financials = computeCropFinancials(crop, transactions);
  const statusMeta =
    CULTIVATION_STATUSES.find((status) => status.id === crop.cultivationStatus) ||
    CULTIVATION_STATUSES[0];
  const netClass = financials.net < 0 ? 'text-light-error' : 'text-light-primary';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={crop.name} size="md">
      <div className="flex items-center gap-gutter-sm">
        <Badge variant={statusMeta.variant}>{t(statusMeta.labelKey)}</Badge>
        <span className="font-body text-body-sm text-light-on-surface-variant">
          {t(`season.${crop.season}`)} · {formatArea(crop.areaAcres)} {t('common.acres')}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
        <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant">
          <p className="font-body text-body-sm text-light-on-surface-variant">{t('crops.expenses')}</p>
          <p className="font-headline text-headline-sm text-light-error tabular-nums mt-1">
            {formatCurrency(financials.expenses)}
          </p>
        </div>
        <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant">
          <p className="font-body text-body-sm text-light-on-surface-variant">{t('crops.sales')}</p>
          <p className="font-headline text-headline-sm text-light-on-surface tabular-nums mt-1">
            {formatCurrency(financials.income)}
          </p>
        </div>
        <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant">
          <p className="font-body text-body-sm text-light-on-surface-variant">{t('crops.net')}</p>
          <p className={`font-headline text-headline-sm tabular-nums mt-1 ${netClass}`}>
            {financials.net < 0 ? '−' : ''}
            {formatCurrency(Math.abs(financials.net))}
          </p>
        </div>
      </div>

      <div className="divide-y divide-light-outline-variant border-t border-light-outline-variant pt-gutter-sm">
        <DetailRow label={t('crops.variety')} value={crop.variety || '—'} />
        <DetailRow label={t('crops.sowingDate')} value={formatDate(crop.sowingDate)} />
        <DetailRow label={t('crops.expectedHarvest')} value={crop.expectedHarvestDate ? formatDate(crop.expectedHarvestDate) : '—'} />
        <DetailRow label={t('crops.location')} value={crop.location || '—'} />
        <DetailRow label={t('crops.farm')} value={crop.farmName || '—'} />
      </div>

      <div className="flex items-center justify-between gap-gutter-sm pt-gutter-sm">
        <Button
          variant="ghost"
          icon="delete"
          className="text-light-error"
          onClick={() => onDelete?.(crop)}
        >
          {t('common.delete')}
        </Button>
        <div className="flex items-center gap-gutter-sm">
          <Button variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
          <Button icon="edit" onClick={() => onEdit?.(crop)}>
            {t('common.edit')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
