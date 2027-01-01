import { useMemo, useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import ConfirmDialog from '../components/common/ConfirmDialog';
import StatCard from '../components/StatCard';
import MandiPriceChart from '../components/mandi/MandiPriceChart';
import MandiPriceFormModal from '../components/mandi/MandiPriceFormModal';
import { LoadingState, ErrorState, EmptyState } from '../components/common/StateViews';
import { useMandi } from '../context/MandiContext';
import { useTranslation } from '../context/SettingsContext';
import { COMMODITIES, DISTRICTS, STATES } from '../constants/app';
import { computeMandiNetReturn } from '../utils/finance';
import { formatCurrency, formatDate } from '../utils/format';

export default function MandiPricesPage() {
  const { rates, history, status, error, loadMandi, deleteRate } = useMandi();
  const { t } = useTranslation();

  const [commodity, setCommodity] = useState('all');
  const [search, setSearch] = useState('');
  const [district, setDistrict] = useState('all');
  const [state, setState] = useState('all');

  const [formState, setFormState] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Determine whether any live (government-sourced) prices are present.
  const hasLiveData = rates.some((r) => !r.isDemonstration && r.source !== 'Manual entry');
  const hasOnlyDemoData = rates.length > 0 && rates.every((r) => r.isDemonstration);

  const filteredRates = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rates.filter((row) => {
      if (commodity !== 'all' && row.commodity !== commodity) return false;
      if (district !== 'all' && row.district !== district) return false;
      if (state !== 'all' && row.state !== state) return false;
      if (query && !`${row.mandi} ${row.commodity} ${row.variety}`.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [rates, commodity, district, state, search]);

  const topRate = filteredRates[0];

  const commodityHistory = useMemo(() => {
    const target = commodity !== 'all' ? commodity : topRate?.commodity;
    if (!target) return [];
    return history.filter((row) => row.commodity === target);
  }, [history, commodity, topRate]);

  const hasFilters = Boolean(search) || commodity !== 'all' || district !== 'all' || state !== 'all';
  const clearFilters = () => {
    setSearch('');
    setCommodity('all');
    setDistrict('all');
    setState('all');
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteRate(deleteTarget.id);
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
        onRetry={loadMandi}
        retryLabel={t('common.retry')}
      />
    );
  }

  return (
    <>
      <PageHeader title={t('mandi.title')} subtitle={t('mandi.subtitle')}>
        <Button icon="add" onClick={() => setFormState({ mode: 'create', rate: null })}>
          {t('mandi.manualEntry')}
        </Button>
      </PageHeader>

      <div
        role="note"
        className="flex items-start gap-gutter-sm rounded-md border border-light-warning-container bg-light-warning-container/60 px-gutter-base py-gutter-md"
      >
        <span
          className="material-symbols-outlined text-light-on-warning-container shrink-0"
          style={{ fontSize: '20px' }}
          aria-hidden="true"
        >
          info
        </span>
        <p className="font-body text-body-sm text-light-on-warning-container">
          {hasLiveData ? t('mandi.liveDataNotice') : t('mandi.demoNoticeLong')}
        </p>
      </div>

      {topRate && (
        <section
          aria-label="Market overview"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-base lg:gap-gutter-lg"
        >
          <StatCard
            label={t('mandi.selectedCommodity')}
            value={commodity === 'all' ? topRate.commodity : commodity}
            icon="storefront"
            iconBgClass="bg-light-primary-container text-light-on-primary-container"
            subtext={t('mandi.distanceKm', { value: topRate.distanceKm })}
          />
          <StatCard
            label={t('mandi.latestModalPrice')}
            value={`${formatCurrency(topRate.modalPrice)}${t('common.perQtl')}`}
            valueClass="text-light-primary"
            icon="trending_up"
            iconBgClass="bg-light-primary-container text-light-on-primary-container"
            subtext={topRate.mandi}
          />
          <StatCard
            label={t('mandi.minMaxRange')}
            value={`${formatCurrency(topRate.minPrice)} – ${formatCurrency(topRate.maxPrice)}`}
            icon="swap_vert"
            iconBgClass="bg-light-surface-container-high text-light-on-primary-container"
            subtext={t('common.perQtl')}
          />
          <StatCard
            label={t('mandi.estNetReturn')}
            value={`${formatCurrency(
              computeMandiNetReturn({
                modalPrice: topRate.modalPrice,
                transportCostPerQtl: topRate.transportCostPerQtl,
              })
            )}${t('common.perQtl')}`}
            icon="local_shipping"
            iconBgClass="bg-light-warning-container text-light-on-warning-container"
            subtext={t('mandi.transportPerQtl')}
          />
        </section>
      )}

      <section className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-base flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          {['all', ...COMMODITIES].map((item) => {
            const active = commodity === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setCommodity(item)}
                className={`px-gutter-md py-1.5 rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {item === 'all' ? t('common.allCommodities') : item}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col md:flex-row gap-gutter-md">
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
              placeholder={t('mandi.searchPlaceholder')}
              aria-label={t('mandi.searchPlaceholder')}
              className="w-full pl-9 pr-3 py-2 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-sm focus:border-light-primary focus:outline-none"
            />
          </div>

          <select
            aria-label={t('mandi.districtLabel')}
            value={district}
            onChange={(event) => setDistrict(event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md py-2 px-3"
          >
            <option value="all">{t('common.allDistricts')}</option>
            {DISTRICTS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            aria-label={t('mandi.stateLabel')}
            value={state}
            onChange={(event) => setState(event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md py-2 px-3"
          >
            <option value="all">{t('common.all')}</option>
            {STATES.map((item) => (
              <option key={item} value={item}>
                {item}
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

      <MandiPriceChart commodity={commodity !== 'all' ? commodity : topRate?.commodity} data={commodityHistory} />

      {filteredRates.length ? (
        <div className="w-full overflow-x-auto bg-light-surface-container border border-light-outline-variant rounded-md shadow-sm">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                {[
                  'mandiName',
                  'commodity',
                  'distance',
                  'common minPrice',
                  'modalPrice',
                  'transport',
                  'estNetPerQtl',
                  'updated',
                ].map((key) => (
                  <th key={key} scope="col" className="py-gutter-md px-gutter-base text-light-on-surface">
                    <span className="font-label text-label-md">
                      {key === 'common minPrice'
                        ? `${t('common.minPrice')} / ${t('common.maxPrice')}`
                        : t(`mandi.${key}`)}
                    </span>
                  </th>
                ))}
                <th scope="col" className="py-gutter-md px-gutter-base text-right text-light-on-surface">
                  <span className="font-label text-label-md">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filteredRates.map((row) => {
                const net = computeMandiNetReturn({
                  modalPrice: row.modalPrice,
                  transportCostPerQtl: row.transportCostPerQtl,
                });
                const isManual = !row.isDemonstration && row.source === 'Manual entry';
                const isLive = !row.isDemonstration && row.source && row.source !== 'Manual entry' && row.source !== 'Demonstration data';
                return (
                  <tr key={row.id} className="hover:bg-light-surface-container-low transition-colors duration-state-change">
                    <td className="py-gutter-md px-gutter-base">
                      <p className="font-title text-title-md text-light-on-surface">{row.mandi}</p>
                      <div className="flex items-center gap-gutter-xs mt-1">
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {row.district}, {row.state}
                        </span>
                        {isLive && (
                          <Badge variant="success">Live</Badge>
                        )}
                        {isManual && (
                          <Badge variant="neutral">{t('common.manualEntry')}</Badge>
                        )}
                        {row.isDemonstration && (
                          <Badge variant="warning">{t('common.demoData')}</Badge>
                        )}
                      </div>
                    </td>
                    <td className="py-gutter-md px-gutter-base font-body text-body-md text-light-on-surface">
                      {row.commodity} ({row.variety})
                    </td>
                    <td className="py-gutter-md px-gutter-base font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {t('mandi.distanceKm', { value: row.distanceKm })}
                    </td>
                    <td className="py-gutter-md px-gutter-base font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {formatCurrency(row.minPrice)} – {formatCurrency(row.maxPrice)}
                    </td>
                    <td className="py-gutter-md px-gutter-base font-label text-label-lg text-light-on-surface tabular-nums">
                      {formatCurrency(row.modalPrice)}
                    </td>
                    <td className="py-gutter-md px-gutter-base font-body text-body-sm text-light-error tabular-nums">
                      −{formatCurrency(row.transportCostPerQtl)}
                    </td>
                    <td className="py-gutter-md px-gutter-base font-label text-label-lg text-light-primary tabular-nums">
                      {formatCurrency(net)}
                    </td>
                    <td className="py-gutter-md px-gutter-base font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {formatDate(row.updatedDate)}
                    </td>
                    <td className="py-gutter-md px-gutter-base">
                      {isManual ? (
                        <div className="flex items-center justify-end gap-gutter-xs">
                          <button
                            type="button"
                            onClick={() => setFormState({ mode: 'edit', rate: row })}
                            aria-label={`${t('common.edit')} ${row.mandi}`}
                            className="p-gutter-xs rounded text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
                              edit
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(row)}
                            aria-label={`${t('common.delete')} ${row.mandi}`}
                            className="p-gutter-xs rounded text-light-on-surface-variant hover:text-light-error cursor-pointer"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      ) : (
                        <span className="block text-right text-light-on-surface-variant">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title={t('mandi.noRates')}
          message={t('mandi.noRatesHint')}
          icon="storefront"
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters} icon="filter_alt_off">
                {t('common.clearFilters')}
              </Button>
            ) : null
          }
        />
      )}

      {formState && (
        <MandiPriceFormModal
          isOpen
          onClose={() => setFormState(null)}
          mode={formState.mode}
          rate={formState.rate}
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
