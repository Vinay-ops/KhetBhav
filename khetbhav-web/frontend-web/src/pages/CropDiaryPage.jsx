import { useMemo, useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import ConfirmDialog from '../components/common/ConfirmDialog';
import StatCard from '../components/StatCard';
import TransactionsTable from '../components/TransactionsTable';
import TransactionFormModal from '../components/diary/TransactionFormModal';
import { LoadingState, ErrorState } from '../components/common/StateViews';
import { useCrops } from '../context/CropsContext';
import { useDiary } from '../context/DiaryContext';
import { useTranslation } from '../context/SettingsContext';
import { EXPENSE_CATEGORIES, SALE_CATEGORY } from '../constants/app';
import { computeTotals } from '../utils/finance';
import { formatCurrency } from '../utils/format';
import { useFilteredTransactions } from '../hooks/useFilteredTransactions';

const EMPTY_FILTERS = { cropId: 'all', categoryId: 'all', search: '', from: '', to: '' };

export default function CropDiaryPage() {
  const { crops } = useCrops();
  const { transactions, status, error, loadTransactions, deleteTransaction } = useDiary();
  const { t } = useTranslation();

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [formState, setFormState] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useFilteredTransactions(transactions, filters);
  const rows = useMemo(
    () => [...filtered].sort((a, b) => new Date(b.date) - new Date(a.date)),
    [filtered]
  );
  const totals = useMemo(() => computeTotals(rows), [rows]);

  const setFilter = (key, value) => setFilters((prev) => ({ ...prev, [key]: value }));
  const hasFilters = Object.entries(filters).some(([key, value]) => value !== EMPTY_FILTERS[key]);

  const categoryOptions = [SALE_CATEGORY, ...EXPENSE_CATEGORIES];

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTransaction(deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      // Errors are surfaced through the toast provider.
    } finally {
      setDeleting(false);
    }
  };

  if (status === 'loading') {
    return <LoadingState message={t('common.loading')} />;
  }

  if (status === 'error' || error) {
    return (
      <ErrorState
        title={t('common.errorTitle')}
        message={t('common.errorMessage')}
        onRetry={loadTransactions}
        retryLabel={t('common.retry')}
      />
    );
  }

  return (
    <>
      <PageHeader title={t('diary.title')} subtitle={t('diary.subtitle')}>
        <Button
          variant="secondary"
          icon="remove_circle_outline"
          onClick={() => setFormState({ mode: 'create', type: 'expense', transaction: null })}
        >
          {t('diary.addExpense')}
        </Button>
        <Button
          icon="add_circle_outline"
          onClick={() => setFormState({ mode: 'create', type: 'income', transaction: null })}
        >
          {t('diary.addSale')}
        </Button>
      </PageHeader>

      <section
        aria-label="Diary financial summary"
        className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-base lg:gap-gutter-lg"
      >
        <StatCard
          label={t('common.totalExpenses')}
          value={formatCurrency(totals.expenses)}
          icon="receipt_long"
          iconBgClass="bg-light-error-container text-light-on-error-container"
          subtext={t('dashboard.totalExpensesHint')}
        />
        <StatCard
          label={t('common.totalIncome')}
          value={formatCurrency(totals.income)}
          icon="payments"
          iconBgClass="bg-light-primary-container text-light-on-primary-container"
          subtext={t('dashboard.totalEarningsHint', { count: totals.count })}
        />
        <StatCard
          label={totals.net < 0 ? t('dashboard.netLoss') : t('common.netProfit')}
          value={`${totals.net < 0 ? '−' : ''}${formatCurrency(Math.abs(totals.net))}`}
          valueClass={totals.net < 0 ? 'text-light-error' : 'text-light-primary'}
          icon={totals.net < 0 ? 'trending_down' : 'trending_up'}
          iconBgClass="bg-light-primary-container text-light-on-primary-container"
          subtext={t('common.totalIncome')}
        />
      </section>

      <section className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-base flex flex-col gap-gutter-md">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-gutter-md">
          <div className="flex-1 relative">
            <span
              className="material-symbols-outlined absolute left-3 top-2.5 text-light-on-surface-variant pointer-events-none"
              style={{ fontSize: '18px' }}
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={filters.search}
              onChange={(event) => setFilter('search', event.target.value)}
              placeholder={t('diary.searchPlaceholder')}
              aria-label={t('diary.searchPlaceholder')}
              className="w-full pl-9 pr-3 py-2 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-sm focus:border-light-primary focus:outline-none"
            />
          </div>

          <select
            aria-label={t('common.crop')}
            value={filters.cropId}
            onChange={(event) => setFilter('cropId', event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md py-2 px-3"
          >
            <option value="all">{t('common.allCrops')}</option>
            {crops.map((crop) => (
              <option key={crop.id} value={crop.id}>
                {crop.name}
              </option>
            ))}
          </select>

          <select
            aria-label={t('common.category')}
            value={filters.categoryId}
            onChange={(event) => setFilter('categoryId', event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md py-2 px-3"
          >
            <option value="all">{t('common.allCategories')}</option>
            {categoryOptions.map((category) => (
              <option key={category.id} value={category.id}>
                {t(category.labelKey)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <label htmlFor="diary-from" className="font-label text-label-md text-light-on-surface">
              {t('common.from')}
            </label>
            <input
              id="diary-from"
              type="date"
              value={filters.from}
              onChange={(event) => setFilter('from', event.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-sm py-2 px-3"
            />
          </div>
          <div className="flex items-center gap-gutter-sm">
            <label htmlFor="diary-to" className="font-label text-label-md text-light-on-surface">
              {t('common.to')}
            </label>
            <input
              id="diary-to"
              type="date"
              value={filters.to}
              onChange={(event) => setFilter('to', event.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-sm py-2 px-3"
            />
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => setFilters(EMPTY_FILTERS)}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md cursor-pointer"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
                filter_alt_off
              </span>
              {t('common.clearFilters')}
            </button>
          )}
        </div>
      </section>

      <TransactionsTable
        transactions={rows}
        crops={crops}
        title={t('diary.title')}
        subtitle={t('diary.subtitle')}
        emptyTitle={t('diary.noTransactions')}
        emptyHint={t('diary.noTransactionsHint')}
        onEdit={(tx) => setFormState({ mode: 'edit', type: tx.type, transaction: tx })}
        onDelete={(tx) => setDeleteTarget(tx)}
      />

      {formState && (
        <TransactionFormModal
          isOpen
          onClose={() => setFormState(null)}
          mode={formState.mode}
          initialType={formState.type}
          transaction={formState.transaction}
          lockType={formState.mode === 'edit'}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={t('diary.deleteConfirmTitle')}
        message={t('diary.deleteConfirmMessage')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
