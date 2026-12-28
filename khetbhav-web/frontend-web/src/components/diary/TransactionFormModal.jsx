import { useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { TextField, SelectField } from '../common/FormFields';
import { useCrops } from '../../context/CropsContext';
import { useDiary } from '../../context/DiaryContext';
import { useTranslation } from '../../context/SettingsContext';
import { EXPENSE_CATEGORIES, UNITS, DEFAULT_UNIT } from '../../constants/app';
import { validateExpense, validateSale } from '../../utils/validation';
import { multiplyCurrency } from '../../utils/number';
import { formatCurrency, todayIso } from '../../utils/format';

function toFormState(transaction, initialType) {
  const type = transaction?.type || initialType || 'expense';
  return {
    type,
    cropId: transaction?.cropId || '',
    categoryId: transaction?.categoryId && transaction.categoryId !== 'crop-sale'
      ? transaction.categoryId
      : EXPENSE_CATEGORIES[0].id,
    description: transaction?.description || '',
    amount: transaction?.amount !== undefined && type === 'expense' ? String(transaction.amount) : '',
    quantity: transaction?.quantity !== undefined ? String(transaction.quantity) : '',
    unit: transaction?.unit || DEFAULT_UNIT,
    pricePerUnit:
      transaction?.pricePerUnit !== undefined ? String(transaction.pricePerUnit) : '',
    date: transaction?.date ? String(transaction.date).slice(0, 10) : todayIso(),
    mandi: transaction?.mandi || '',
  };
}

/**
 * Single source of truth for creating / editing diary entries.
 * Handles both farming expenses and crop sales with validation.
 */
export default function TransactionFormModal({
  isOpen,
  onClose,
  mode = 'create',
  initialType = 'expense',
  transaction = null,
  lockType = false,
}) {
  const { crops } = useCrops();
  const { addTransaction, updateTransaction } = useDiary();
  const { t } = useTranslation();

  const [form, setForm] = useState(() => toFormState(transaction, initialType));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const isSale = form.type === 'income';
  const cropOptions = crops.map((crop) => ({ value: crop.id, label: `${crop.name} (${crop.variety})` }));
  const saleTotal = multiplyCurrency(form.quantity, form.pricePerUnit);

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

    const values = isSale
      ? {
          cropId: form.cropId,
          quantity: form.quantity,
          unit: form.unit,
          pricePerUnit: form.pricePerUnit,
          date: form.date,
        }
      : {
          cropId: form.cropId,
          categoryId: form.categoryId,
          description: form.description,
          amount: form.amount,
          date: form.date,
        };

    const result = isSale ? validateSale(values) : validateExpense(values);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    const payload = isSale
      ? {
          type: 'income',
          cropId: form.cropId,
          quantity: Number(form.quantity),
          unit: form.unit,
          pricePerUnit: Number(form.pricePerUnit),
          date: form.date,
          mandi: form.mandi.trim(),
          buyer: form.mandi.trim(),
          description:
            form.description.trim() || `${crops.find((c) => c.id === form.cropId)?.name || ''} sale`,
        }
      : {
          type: 'expense',
          cropId: form.cropId,
          categoryId: form.categoryId,
          description: form.description.trim(),
          amount: Number(form.amount),
          date: form.date,
        };

    setSubmitting(true);
    try {
      if (mode === 'edit' && transaction) {
        await updateTransaction(transaction.id, payload);
      } else {
        await addTransaction(payload);
      }
      onClose();
    } catch {
      // Errors are surfaced through the toast provider.
    } finally {
      setSubmitting(false);
    }
  };

  const title = isSale
    ? mode === 'edit'
      ? t('diary.editSale')
      : t('diary.addSale')
    : mode === 'edit'
      ? t('diary.editExpense')
      : t('diary.addExpense');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        {!lockType && (
          <SelectField
            id="tx-type"
            label={t('common.type')}
            value={form.type}
            onChange={(event) => setField('type', event.target.value)}
            options={[
              { value: 'expense', label: t('common.expense') },
              { value: 'income', label: t('diary.addSale') },
            ]}
          />
        )}

        <SelectField
          id="tx-crop"
          label={t('common.crop')}
          required
          error={errors.cropId ? t(errors.cropId) : ''}
          placeholder={t('validation.cropRequired')}
          value={form.cropId}
          onChange={(event) => setField('cropId', event.target.value)}
          options={cropOptions}
        />

        {isSale ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <TextField
                id="tx-quantity"
                label={t('diary.quantityLabel')}
                type="number"
                min="0"
                step="0.01"
                required
                error={errors.quantity ? t(errors.quantity) : ''}
                value={form.quantity}
                onChange={(event) => setField('quantity', event.target.value)}
              />
              <SelectField
                id="tx-unit"
                label={t('settings.measurementUnit')}
                required
                value={form.unit}
                onChange={(event) => setField('unit', event.target.value)}
                options={UNITS.map((unit) => ({ value: unit.id, label: t(unit.labelKey) }))}
              />
            </div>
            <TextField
              id="tx-price"
              label={t('diary.pricePerUnit', { unit: t(`unit.${form.unit}`) })}
              type="number"
              min="0"
              step="0.01"
              required
              error={errors.pricePerUnit ? t(errors.pricePerUnit) : ''}
              value={form.pricePerUnit}
              onChange={(event) => setField('pricePerUnit', event.target.value)}
            />
            <TextField
              id="tx-mandi"
              label={t('diary.buyerMandi')}
              placeholder={t('diary.buyerMandiPlaceholder')}
              value={form.mandi}
              onChange={(event) => setField('mandi', event.target.value)}
            />
            <div className="flex items-center justify-between px-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {t('common.amount')}
              </span>
              <span className="font-label text-label-lg text-light-primary tabular-nums">
                {formatCurrency(saleTotal)}
              </span>
            </div>
          </>
        ) : (
          <>
            <SelectField
              id="tx-category"
              label={t('common.category')}
              required
              error={errors.categoryId ? t(errors.categoryId) : ''}
              value={form.categoryId}
              onChange={(event) => setField('categoryId', event.target.value)}
              options={EXPENSE_CATEGORIES.map((category) => ({
                value: category.id,
                label: t(category.labelKey),
              }))}
            />
            <TextField
              id="tx-description"
              label={t('common.description')}
              required
              placeholder={t('diary.expensePlaceholder')}
              error={errors.description ? t(errors.description) : ''}
              value={form.description}
              onChange={(event) => setField('description', event.target.value)}
            />
            <TextField
              id="tx-amount"
              label={`${t('common.amount')} (₹)`}
              type="number"
              min="0"
              step="0.01"
              required
              error={errors.amount ? t(errors.amount) : ''}
              value={form.amount}
              onChange={(event) => setField('amount', event.target.value)}
            />
          </>
        )}

        <TextField
          id="tx-date"
          label={t('common.date')}
          type="date"
          required
          error={errors.date ? t(errors.date) : ''}
          value={form.date}
          onChange={(event) => setField('date', event.target.value)}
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
