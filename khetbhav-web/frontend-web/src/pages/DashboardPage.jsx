import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import AddEntryModal from '../components/AddEntryModal';
import CropCard from '../components/CropCard';
import FinancialChart from '../components/FinancialChart';
import MandiSnapshot from '../components/MandiSnapshot';
import StatCard from '../components/StatCard';
import TransactionsTable from '../components/TransactionsTable';
import WelcomeSection from '../components/WelcomeSection';
import { LoadingState, ErrorState } from '../components/common/StateViews';
import { useCrops } from '../context/CropsContext';
import { useDiary } from '../context/DiaryContext';
import { useMandi } from '../context/MandiContext';
import { useSettings, useTranslation } from '../context/SettingsContext';
import {
  computeCropProfitability,
  computeMonthlySeries,
  computeNetProfit,
  computeProfitMargin,
  computeTotalArea,
  computeTotals,
} from '../utils/finance';
import { formatArea, formatCurrency, formatPercent } from '../utils/format';
import { useDisclosure } from '../hooks/useDisclosure';

export default function DashboardPage() {
  const { crops, status: cropsStatus, loadCrops } = useCrops();
  const { transactions, status: diaryStatus, loadTransactions } = useDiary();
  const { rates } = useMandi();
  const { profile } = useSettings();
  const { t } = useTranslation();
  const { searchQuery = '' } = useOutletContext() || {};

  const [season, setSeason] = useState('all');
  const entryModal = useDisclosure(false);

  const seasonCrops = useMemo(
    () => (season === 'all' ? crops : crops.filter((crop) => crop.season === season)),
    [crops, season]
  );

  const seasonCropIds = useMemo(() => new Set(seasonCrops.map((crop) => crop.id)), [seasonCrops]);

  const seasonTransactions = useMemo(
    () =>
      season === 'all'
        ? transactions
        : transactions.filter((tx) => seasonCropIds.has(tx.cropId)),
    [transactions, season, seasonCropIds]
  );

  const totals = useMemo(() => computeTotals(seasonTransactions), [seasonTransactions]);
  const activeCrops = useMemo(
    () => seasonCrops.filter((crop) => crop.cultivationStatus !== 'harvested'),
    [seasonCrops]
  );
  const totalArea = useMemo(() => computeTotalArea(seasonCrops), [seasonCrops]);
  const margin = computeProfitMargin(totals.income, totals.net);
  const salesCount = seasonTransactions.filter((tx) => tx.type === 'income').length;

  const monthlySeries = useMemo(() => computeMonthlySeries(seasonTransactions, 6), [seasonTransactions]);

  const profitability = useMemo(
    () => computeCropProfitability(activeCrops, transactions),
    [activeCrops, transactions]
  );

  const recentTransactions = useMemo(() => {
    const query = String(searchQuery).trim().toLowerCase();
    return [...transactions]
      .filter((tx) => {
        if (!query) return true;
        return `${tx.description} ${tx.mandi || ''}`.toLowerCase().includes(query);
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [transactions, searchQuery]);

  const seasonLabel = season === 'all' ? t('season.all') : t(`season.${season}`);

  if (cropsStatus === 'loading' || diaryStatus === 'loading') {
    return <LoadingState message={t('common.loading')} />;
  }

  if (cropsStatus === 'error' || diaryStatus === 'error') {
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
      <WelcomeSection
        name={profile?.shortName || profile?.name}
        season={season}
        onSeasonChange={setSeason}
        onOpenEntryModal={entryModal.open}
      />

      <section
        aria-label="Financial Overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-base lg:gap-gutter-lg items-stretch"
      >
        <StatCard
          label={t('dashboard.totalExpenses')}
          value={formatCurrency(totals.expenses)}
          icon="receipt_long"
          iconBgClass="bg-light-error-container text-light-on-error-container"
          subtext={t('dashboard.totalExpensesHint')}
        />
        <StatCard
          label={t('dashboard.totalEarnings')}
          value={formatCurrency(totals.income)}
          icon="payments"
          iconBgClass="bg-light-primary-container text-light-on-primary-container"
          subtext={t('dashboard.totalEarningsHint', { count: salesCount })}
        />
        <StatCard
          label={totals.net < 0 ? t('dashboard.netLoss') : t('dashboard.netProfit')}
          value={`${totals.net < 0 ? '−' : ''}${formatCurrency(Math.abs(totals.net))}`}
          valueClass={totals.net < 0 ? 'text-light-error' : 'text-light-primary'}
          icon={totals.net < 0 ? 'trending_down' : 'trending_up'}
          iconBgClass="bg-light-primary-container text-light-on-primary-container"
          badgeText={t('dashboard.margin', { value: formatPercent(margin) })}
          subtext={seasonLabel}
        />
        <StatCard
          label={t('dashboard.activeCrops')}
          value={String(activeCrops.length)}
          icon="eco"
          iconBgClass="bg-light-surface-container-high text-light-on-primary-container"
          subtext={t('dashboard.activeCropsHint', {
            crops: seasonCrops.length,
            area: formatArea(totalArea),
          })}
        />
      </section>

      <section
        aria-label="Financial Analytics and Mandi Snapshot"
        className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch"
      >
        <FinancialChart data={monthlySeries} />
        <MandiSnapshot rates={rates} />
      </section>

      <section aria-labelledby="active-crops-heading" className="flex flex-col gap-gutter-base">
        <div className="flex items-center justify-between">
          <div>
            <h3
              id="active-crops-heading"
              className="font-headline text-headline-md text-light-on-surface"
            >
              {t('dashboard.activeCropsTitle')}
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {t('dashboard.activeCropsSubtitle')}
            </p>
          </div>
        </div>

        {profitability.length ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-base lg:gap-gutter-lg items-stretch">
            {profitability.slice(0, 3).map((row) => (
              <CropCard
                key={row.crop.id}
                crop={row.crop}
                financials={{ income: row.income, expenses: row.expenses, net: computeNetProfit(row.income, row.expenses) }}
              />
            ))}
          </div>
        ) : (
          <p className="font-body text-body-md text-light-on-surface-variant">
            {t('dashboard.noActiveCrops')}
          </p>
        )}
      </section>

      <TransactionsTable
        transactions={recentTransactions}
        crops={crops}
        limit={6}
        showViewAll
        emptyTitle={t('dashboard.noTransactions')}
      />

      <AddEntryModal isOpen={entryModal.isOpen} onClose={entryModal.close} initialType="expense" />
    </>
  );
}
