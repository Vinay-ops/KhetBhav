import { useMemo, useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import ConfirmDialog from '../components/common/ConfirmDialog';
import StatCard from '../components/StatCard';
import CropGridCard from '../components/crops/CropGridCard';
import CropFormModal from '../components/crops/CropFormModal';
import CropDetailsModal from '../components/crops/CropDetailsModal';
import { LoadingState, ErrorState, EmptyState } from '../components/common/StateViews';
import { useCrops } from '../context/CropsContext';
import { useDiary } from '../context/DiaryContext';
import { useTranslation } from '../context/SettingsContext';
import { SEASONS, CULTIVATION_STATUSES } from '../constants/app';
import { computeCropProfitability, computeTotalArea, computeTotals } from '../utils/finance';
import { formatArea, formatCurrency } from '../utils/format';
import { useDisclosure } from '../hooks/useDisclosure';

export default function MyCropsPage() {
  const { crops, status, error, loadCrops, deleteCrop } = useCrops();
  const { transactions, status: diaryStatus, loadTransactions } = useDiary();
  const { t } = useTranslation();

  const [search, setSearch] = useState('');
  const [season, setSeason] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [editingCrop, setEditingCrop] = useState(null);
  const [detailCrop, setDetailCrop] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const formModal = useDisclosure(false);
  const detailsModal = useDisclosure(false);
  const confirmModal = useDisclosure(false);

  const financialsByCrop = useMemo(() => {
    const map = new Map();
    computeCropProfitability(crops, transactions).forEach((row) => {
      map.set(row.crop.id, row);
    });
    return map;
  }, [crops, transactions]);

  const filteredCrops = useMemo(() => {
    const query = search.trim().toLowerCase();
    return crops.filter((crop) => {
      if (season !== 'all' && crop.season !== season) return false;
      if (statusFilter !== 'all' && crop.cultivationStatus !== statusFilter) return false;
      if (query) {
        const haystack = `${crop.name} ${crop.variety} ${crop.location} ${crop.farmName}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [crops, season, statusFilter, search]);

  const activeCrops = crops.filter((crop) => crop.cultivationStatus !== 'harvested').length;
  const totalArea = computeTotalArea(crops);
  const totalInvestment = computeTotals(transactions).expenses;
  const completedSeasons = crops.filter((crop) => crop.cultivationStatus === 'harvested').length;

  const hasFilters = Boolean(search) || season !== 'all' || statusFilter !== 'all';

  const openCreate = () => {
    setEditingCrop(null);
    formModal.open();
  };

  const openEdit = (crop) => {
    setDetailCrop(null);
    detailsModal.close();
    setEditingCrop(crop);
    formModal.open();
  };

  const openDetails = (crop) => {
    setDetailCrop(crop);
    detailsModal.open();
  };

  const requestDelete = (crop) => {
    setDeleteTarget(crop);
    confirmModal.open();
  };

  const clearFilters = () => {
    setSearch('');
    setSeason('all');
    setStatusFilter('all');
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCrop(deleteTarget.id);
      if (detailCrop?.id === deleteTarget.id) {
        detailsModal.close();
        setDetailCrop(null);
      }
      confirmModal.close();
      setDeleteTarget(null);
    } catch {
      // Errors are surfaced through the toast provider.
    } finally {
      setDeleting(false);
    }
  };

  if (status === 'loading' || diaryStatus === 'loading') {
    return <LoadingState message={t('common.loading')} />;
  }

  if (status === 'error' || error) {
    return (
      <ErrorState
        title={t('common.errorTitle')}
        message={t('common.errorMessage')}
        onRetry={() => {
          loadCrops();
          loadTransactions();
        }}
        retryLabel={t('common.retry')}
      />
    );
  }

  return (
    <>
      <PageHeader title={t('crops.title')} subtitle={t('crops.subtitle')}>
        <Button icon="add" onClick={openCreate}>
          {t('crops.addCrop')}
        </Button>
      </PageHeader>

      <section
        aria-label="Crop overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-base lg:gap-gutter-lg"
      >
        <StatCard
          label={t('crops.totalActiveCrops')}
          value={String(activeCrops)}
          icon="eco"
          iconBgClass="bg-light-primary-container text-light-on-primary-container"
          subtext={t('crops.subtitle')}
        />
        <StatCard
          label={t('crops.cultivatedLand')}
          value={`${formatArea(totalArea)} ${t('common.acres')}`}
          icon="landscape"
          iconBgClass="bg-light-surface-container-high text-light-on-primary-container"
          subtext={`${crops.length} ${t('common.crop')}`}
        />
        <StatCard
          label={t('crops.totalInvestment')}
          value={formatCurrency(totalInvestment)}
          icon="payments"
          iconBgClass="bg-light-error-container text-light-on-error-container"
          subtext={t('dashboard.totalExpensesHint')}
        />
        <StatCard
          label={t('crops.completedSeasons')}
          value={String(completedSeasons)}
          icon="task_alt"
          iconBgClass="bg-light-primary-container text-light-on-primary-container"
          subtext={t('crops.cultivationStatus')}
        />
      </section>

      <section className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-base flex flex-col md:flex-row items-stretch md:items-center gap-gutter-md">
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
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('crops.searchPlaceholder')}
            aria-label={t('crops.searchPlaceholder')}
            className="w-full pl-9 pr-3 py-2 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-sm focus:border-light-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-gutter-md">
          <label className="sr-only" htmlFor="crops-season-filter">
            {t('crops.filterSeason')}
          </label>
          <select
            id="crops-season-filter"
            value={season}
            onChange={(event) => setSeason(event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md py-2 px-3"
          >
            <option value="all">{t('season.all')}</option>
            {SEASONS.map((item) => (
              <option key={item.id} value={item.id}>
                {t(item.labelKey)}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="crops-status-filter">
            {t('crops.filterStatus')}
          </label>
          <select
            id="crops-status-filter"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md py-2 px-3"
          >
            <option value="all">{t('common.all')}</option>
            {CULTIVATION_STATUSES.map((item) => (
              <option key={item.id} value={item.id}>
                {t(item.labelKey)}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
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

      {filteredCrops.length ? (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-base lg:gap-gutter-lg items-stretch">
          {filteredCrops.map((crop) => (
            <CropGridCard
              key={crop.id}
              crop={crop}
              financials={financialsByCrop.get(crop.id)}
              onView={openDetails}
              onEdit={openEdit}
              onDelete={requestDelete}
            />
          ))}
        </section>
      ) : (
        <EmptyState
          title={t('crops.noCrops')}
          message={t('crops.noCropsHint')}
          icon="eco"
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters} icon="filter_alt_off">
                {t('common.clearFilters')}
              </Button>
            ) : (
              <Button onClick={openCreate} icon="add">
                {t('crops.addCrop')}
              </Button>
            )
          }
        />
      )}

      {formModal.isOpen && (
        <CropFormModal
          isOpen={formModal.isOpen}
          onClose={formModal.close}
          mode={editingCrop ? 'edit' : 'create'}
          crop={editingCrop}
        />
      )}

      <CropDetailsModal
        isOpen={detailsModal.isOpen}
        onClose={detailsModal.close}
        crop={detailCrop}
        transactions={transactions}
        onEdit={openEdit}
        onDelete={requestDelete}
      />

      <ConfirmDialog
        isOpen={confirmModal.isOpen}
        title={t('crops.deleteConfirmTitle')}
        message={t('crops.deleteConfirmMessage', { name: deleteTarget?.name || '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => {
          confirmModal.close();
          setDeleteTarget(null);
        }}
      />
    </>
  );
}
