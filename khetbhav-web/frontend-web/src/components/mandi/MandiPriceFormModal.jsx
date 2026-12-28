import { useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { TextField, SelectField } from '../common/FormFields';
import { useMandi } from '../../context/MandiContext';
import { useTranslation } from '../../context/SettingsContext';
import { COMMODITIES, DISTRICTS, STATES } from '../../constants/app';
import { validateMandiPrice } from '../../utils/validation';
import { toDateInputValue, todayIso } from '../../utils/format';

function toFormState(rate) {
  return {
    mandi: rate?.mandi || '',
    commodity: rate?.commodity || COMMODITIES[0],
    variety: rate?.variety || '',
    district: rate?.district || DISTRICTS[0],
    state: rate?.state || STATES[0],
    modalPrice: rate?.modalPrice !== undefined && rate?.modalPrice !== null ? String(rate.modalPrice) : '',
    minPrice: rate?.minPrice !== undefined && rate?.minPrice !== null ? String(rate.minPrice) : '',
    maxPrice: rate?.maxPrice !== undefined && rate?.maxPrice !== null ? String(rate.maxPrice) : '',
    transportCostPerQtl:
      rate?.transportCostPerQtl !== undefined && rate?.transportCostPerQtl !== null
        ? String(rate.transportCostPerQtl)
        : '50',
    updatedDate: rate?.updatedDate ? toDateInputValue(rate.updatedDate) : todayIso(),
  };
}

/**
 * Create / edit a locally-entered mandi price. Records created here are stored
 * on the device and clearly labelled as manual entries (not official feeds).
 */
export default function MandiPriceFormModal({ isOpen, onClose, mode = 'create', rate = null }) {
  const { addRate, updateRate } = useMandi();
  const { t } = useTranslation();

  const [form, setForm] = useState(() => toFormState(rate));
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
    const result = validateMandiPrice(form);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    const payload = {
      mandi: form.mandi.trim(),
      commodity: form.commodity,
      variety: form.variety.trim() || 'Local',
      district: form.district,
      state: form.state,
      modalPrice: Number(form.modalPrice),
      minPrice: form.minPrice ? Number(form.minPrice) : undefined,
      maxPrice: form.maxPrice ? Number(form.maxPrice) : undefined,
      transportCostPerQtl: Number(form.transportCostPerQtl) || 0,
      updatedDate: form.updatedDate,
    };

    setSubmitting(true);
    try {
      if (mode === 'edit' && rate) {
        await updateRate(rate.id, payload);
      } else {
        await addRate(payload);
      }
      onClose();
    } catch {
      // Errors are surfaced through the toast provider.
    } finally {
      setSubmitting(false);
    }
  };

  const title = mode === 'edit' ? t('mandi.manualEntry') : t('mandi.addManualPrice');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="lg">
      <p className="font-body text-body-sm text-light-on-surface-variant">{t('mandi.manualNotice')}</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <TextField
            id="mandi-name"
            label={t('mandi.mandiName')}
            required
            placeholder={t('mandi.mandiPlaceholder')}
            error={errors.mandi ? t(errors.mandi) : ''}
            value={form.mandi}
            onChange={(event) => setField('mandi', event.target.value)}
          />
          <SelectField
            id="mandi-commodity"
            label={t('mandi.commodity')}
            required
            error={errors.commodity ? t(errors.commodity) : ''}
            value={form.commodity}
            onChange={(event) => setField('commodity', event.target.value)}
            options={COMMODITIES.map((commodity) => ({ value: commodity, label: commodity }))}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          <TextField
            id="mandi-variety"
            label={t('mandi.variety')}
            value={form.variety}
            onChange={(event) => setField('variety', event.target.value)}
          />
          <SelectField
            id="mandi-district"
            label={t('mandi.districtLabel')}
            value={form.district}
            onChange={(event) => setField('district', event.target.value)}
            options={DISTRICTS.map((district) => ({ value: district, label: district }))}
          />
          <SelectField
            id="mandi-state"
            label={t('mandi.stateLabel')}
            value={form.state}
            onChange={(event) => setField('state', event.target.value)}
            options={STATES.map((state) => ({ value: state, label: state }))}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          <TextField
            id="mandi-min"
            label={t('mandi.minPriceLabel')}
            type="number"
            min="0"
            step="0.01"
            error={errors.minPrice ? t(errors.minPrice) : ''}
            value={form.minPrice}
            onChange={(event) => setField('minPrice', event.target.value)}
          />
          <TextField
            id="mandi-max"
            label={t('mandi.maxPriceLabel')}
            type="number"
            min="0"
            step="0.01"
            error={errors.maxPrice ? t(errors.maxPrice) : ''}
            value={form.maxPrice}
            onChange={(event) => setField('maxPrice', event.target.value)}
          />
          <TextField
            id="mandi-modal"
            label={t('mandi.modalPricePerQtl')}
            type="number"
            min="0"
            step="0.01"
            required
            error={errors.modalPrice ? t(errors.modalPrice) : ''}
            value={form.modalPrice}
            onChange={(event) => setField('modalPrice', event.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <TextField
            id="mandi-transport"
            label={t('mandi.transportPerQtl')}
            type="number"
            min="0"
            step="0.01"
            value={form.transportCostPerQtl}
            onChange={(event) => setField('transportCostPerQtl', event.target.value)}
          />
          <TextField
            id="mandi-date"
            label={t('common.date')}
            type="date"
            value={form.updatedDate}
            onChange={(event) => setField('updatedDate', event.target.value)}
          />
        </div>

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
