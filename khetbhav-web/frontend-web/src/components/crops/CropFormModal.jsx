import { useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { TextField, SelectField } from '../common/FormFields';
import { useCrops } from '../../context/CropsContext';
import { useTranslation } from '../../context/SettingsContext';
import { SEASONS, CULTIVATION_STATUSES } from '../../constants/app';
import { validateCrop } from '../../utils/validation';
import { toDateInputValue, todayIso } from '../../utils/format';

function toFormState(crop) {
  return {
    name: crop?.name || '',
    variety: crop?.variety || '',
    season: crop?.season || SEASONS[0].id,
    areaAcres: crop?.areaAcres !== undefined && crop?.areaAcres !== null ? String(crop.areaAcres) : '',
    sowingDate: crop?.sowingDate ? toDateInputValue(crop.sowingDate) : todayIso(),
    expectedHarvestDate: crop?.expectedHarvestDate ? toDateInputValue(crop.expectedHarvestDate) : '',
    cultivationStatus: crop?.cultivationStatus || CULTIVATION_STATUSES[0].id,
    location: crop?.location || '',
    farmName: crop?.farmName || '',
  };
}

/**
 * Single source of truth for creating and editing crops. Validation messages
 * come from utils/validation and are resolved through the translator.
 */
export default function CropFormModal({ isOpen, onClose, mode = 'create', crop = null }) {
  const { addCrop, updateCrop } = useCrops();
  const { t } = useTranslation();

  const [form, setForm] = useState(() => toFormState(crop));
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
    const result = validateCrop(form);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    const payload = {
      name: form.name.trim(),
      variety: form.variety.trim(),
      season: form.season,
      areaAcres: Number(form.areaAcres),
      sowingDate: form.sowingDate,
      expectedHarvestDate: form.expectedHarvestDate || '',
      cultivationStatus: form.cultivationStatus,
      location: form.location.trim(),
      farmName: form.farmName.trim(),
    };

    setSubmitting(true);
    try {
      if (mode === 'edit' && crop) {
        await updateCrop(crop.id, payload);
      } else {
        await addCrop(payload);
      }
      onClose();
    } catch {
      // Errors are surfaced through the toast provider.
    } finally {
      setSubmitting(false);
    }
  };

  const title = mode === 'edit' ? t('crops.editCrop') : t('crops.addCrop');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="lg">
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <TextField
            id="crop-name"
            label={t('crops.name')}
            required
            placeholder={t('crops.namePlaceholder')}
            error={errors.name ? t(errors.name) : ''}
            value={form.name}
            onChange={(event) => setField('name', event.target.value)}
          />
          <TextField
            id="crop-variety"
            label={t('crops.variety')}
            placeholder={t('crops.varietyPlaceholder')}
            value={form.variety}
            onChange={(event) => setField('variety', event.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <SelectField
            id="crop-season"
            label={t('crops.season')}
            required
            error={errors.season ? t(errors.season) : ''}
            value={form.season}
            onChange={(event) => setField('season', event.target.value)}
            options={SEASONS.map((season) => ({ value: season.id, label: t(season.labelKey) }))}
          />
          <SelectField
            id="crop-status"
            label={t('crops.cultivationStatus')}
            required
            error={errors.cultivationStatus ? t(errors.cultivationStatus) : ''}
            value={form.cultivationStatus}
            onChange={(event) => setField('cultivationStatus', event.target.value)}
            options={CULTIVATION_STATUSES.map((status) => ({
              value: status.id,
              label: t(status.labelKey),
            }))}
          />
        </div>

        <TextField
          id="crop-area"
          label={t('crops.areaAcres')}
          type="number"
          min="0"
          step="0.01"
          required
          error={errors.areaAcres ? t(errors.areaAcres) : ''}
          value={form.areaAcres}
          onChange={(event) => setField('areaAcres', event.target.value)}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <TextField
            id="crop-sowing"
            label={t('crops.sowingDate')}
            type="date"
            required
            error={errors.sowingDate ? t(errors.sowingDate) : ''}
            value={form.sowingDate}
            onChange={(event) => setField('sowingDate', event.target.value)}
          />
          <TextField
            id="crop-harvest"
            label={t('crops.expectedHarvest')}
            type="date"
            error={errors.expectedHarvestDate ? t(errors.expectedHarvestDate) : ''}
            value={form.expectedHarvestDate}
            onChange={(event) => setField('expectedHarvestDate', event.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <TextField
            id="crop-location"
            label={t('crops.location')}
            placeholder={t('crops.locationPlaceholder')}
            value={form.location}
            onChange={(event) => setField('location', event.target.value)}
          />
          <TextField
            id="crop-farm"
            label={t('crops.farm')}
            placeholder={t('crops.farmPlaceholder')}
            value={form.farmName}
            onChange={(event) => setField('farmName', event.target.value)}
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
