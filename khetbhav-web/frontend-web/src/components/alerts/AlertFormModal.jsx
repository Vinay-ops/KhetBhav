import { useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { TextField, SelectField } from '../common/FormFields';
import { useAlerts } from '../../context/AlertsContext';
import { useTranslation } from '../../context/SettingsContext';
import { COMMODITIES } from '../../constants/app';
import { validateAlert } from '../../utils/validation';

function toFormState(alert) {
  return {
    cropName: alert?.cropName || COMMODITIES[0],
    mandi: alert?.mandi || '',
    condition: alert?.condition === 'below' ? 'below' : 'above',
    targetPrice:
      alert?.targetPrice !== undefined && alert?.targetPrice !== null
        ? String(alert.targetPrice)
        : '',
    currentPrice:
      alert?.currentPrice !== undefined && alert?.currentPrice !== null
        ? String(alert.currentPrice)
        : '',
  };
}

/**
 * Create / edit a price alert. Alerts are stored on the device and only
 * evaluated locally — no real push/SMS delivery is wired yet.
 */
export default function AlertFormModal({ isOpen, onClose, mode = 'create', alert = null }) {
  const { addAlert, updateAlert } = useAlerts();
  const { t } = useTranslation();

  const [form, setForm] = useState(() => toFormState(alert));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const result = validateAlert(form);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    const payload = {
      cropName: form.cropName,
      mandi: form.mandi.trim(),
      condition: form.condition,
      targetPrice: Number(form.targetPrice),
      currentPrice: form.currentPrice ? Number(form.currentPrice) : 0,
    };

    setSubmitting(true);
    try {
      if (mode === 'edit' && alert) {
        await updateAlert(alert.id, payload);
      } else {
        await addAlert({ ...payload, enabled: true });
      }
      onClose();
    } catch {
      // Errors are surfaced through the toast provider.
    } finally {
      setSubmitting(false);
    }
  };

  const title = mode === 'edit' ? t('alerts.editAlert') : t('alerts.createAlert');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="md">
      <p className="font-body text-body-sm text-light-on-surface-variant">{t('alerts.notifNotice')}</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <SelectField
          id="alert-commodity"
          label={t('alerts.cropCommodity')}
          required
          error={errors.cropName ? t(errors.cropName) : ''}
          value={form.cropName}
          onChange={(event) => setField('cropName', event.target.value)}
          options={COMMODITIES.map((commodity) => ({ value: commodity, label: commodity }))}
        />

        <TextField
          id="alert-mandi"
          label={t('alerts.mandi')}
          required
          placeholder={t('mandi.mandiPlaceholder')}
          error={errors.mandi ? t(errors.mandi) : ''}
          value={form.mandi}
          onChange={(event) => setField('mandi', event.target.value)}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <SelectField
            id="alert-condition"
            label={t('alerts.condition')}
            required
            error={errors.condition ? t(errors.condition) : ''}
            value={form.condition}
            onChange={(event) => setField('condition', event.target.value)}
            options={[
              { value: 'above', label: t('alerts.conditionAbove') },
              { value: 'below', label: t('alerts.conditionBelow') },
            ]}
          />
          <TextField
            id="alert-target"
            label={t('alerts.targetPrice')}
            type="number"
            min="1"
            step="1"
            required
            error={errors.targetPrice ? t(errors.targetPrice) : ''}
            value={form.targetPrice}
            onChange={(event) => setField('targetPrice', event.target.value)}
          />
        </div>

        <TextField
          id="alert-current"
          label={t('alerts.currentPrice')}
          type="number"
          min="0"
          step="1"
          hint={t('common.optional')}
          value={form.currentPrice}
          onChange={(event) => setField('currentPrice', event.target.value)}
        />

        <div className="flex justify-end gap-gutter-sm pt-gutter-sm">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? t('common.saving') : t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
