import { useMemo } from 'react';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import StatCard from '../components/StatCard';
import FinancialChart from '../components/FinancialChart';
import { LoadingState, ErrorState, EmptyState } from '../components/common/StateViews';
import { useCrops } from '../context/CropsContext';
import { useDiary } from '../context/DiaryContext';
import { useTranslation } from '../context/SettingsContext';
import { EXPENSE_CATEGORIES, SEASONS } from '../constants/app';
import {
  computeCropProfitability,
  computeExpenseBreakdown,
  computeMonthlySeries,
  computeProfitMargin,
  computeSeasonComparison,
  computeTotals,
} from '../utils/finance';
import { formatCurrency, formatDate, formatPercent, todayIso } from '../utils/format';
import { buildCsv, downloadTextFile } from '../utils/report';

export default function ProfitAnalysisPage() {
  const { crops, status: cropsStatus, loadCrops } = useCrops();
  const { transactions, status: diaryStatus, loadTransactions } = useDiary();
  const { t } = useTranslation();

  const totals = useMemo(() => computeTotals(transactions), [transactions]);
  const margin = computeProfitMargin(totals.income, totals.net);
  const monthlySeries = useMemo(() => computeMonthlySeries(transactions, 6), [transactions]);
  const breakdown = useMemo(
    () => computeExpenseBreakdown(transactions, EXPENSE_CATEGORIES),
    [transactions]
  );
  const cropProfit = useMemo(
    () =>
      computeCropProfitability(crops, transactions).sort((a, b) => b.net - a.net),
    [crops, transactions]
  );
  const seasonRows = useMemo(
    () => computeSeasonComparison(crops, transactions, SEASONS),
    [crops, transactions]
  );

  const handleDownload = () => {
    const sections = [
      {
        title: t('analytics.reportHeading'),
        note: t('analytics.reportGenerated', { date: formatDate(new Date()) }),
      },
      {
        title: t('analytics.title'),
        headers: [
          t('analytics.totalInvestment'),
          t('analytics.totalRevenue'),
          t('analytics.netProfit'),
          t('analytics.profitMargin'),
        ],
        rows: [[totals.expenses, totals.income, totals.net, formatPercent(margin)]],
      },
      {
        title: t('analytics.cropWise'),
        headers: [
          t('analytics.reportCrop'),
          t('analytics.reportSeason'),
          t('common.totalExpenses'),
          t('common.totalIncome'),
          t('common.netProfit'),
        ],
        rows: cropProfit.map((row) => [
          row.crop.name,
          t(`season.${row.crop.season}`),
          row.expenses,
          row.income,
          row.net,
        ]),
      },
      {
        title: t('analytics.seasonComparison'),
        headers: [
          t('analytics.reportSeason'),
          t('analytics.investmentLabel'),
          t('analytics.revenueLabel'),
          t('analytics.profitLabel'),
        ],
        rows: seasonRows.map((row) => [t(row.labelKey), row.investment, row.revenue, row.profit]),
      },
    ];

    downloadTextFile(`khetbhav-profit-report-${todayIso()}.csv`, buildCsv(sections));
  };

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

  const hasData = crops.length > 0 || transactions.length > 0;

  return (
    <>
      <PageHeader title={t('analytics.title')} subtitle={t('analytics.subtitle')}>
        <Button icon="download" onClick={handleDownload} disabled={!hasData}>
          {t('analytics.downloadReport')}
        </Button>
      </PageHeader>

      {!hasData ? (
        <EmptyState title={t('analytics.noData')} message={t('analytics.noDataHint')} icon="monitoring" />
      ) : (
        <>
          <section
            aria-label="Profit overview"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-base lg:gap-gutter-lg"
          >
            <StatCard
              label={t('analytics.totalInvestment')}
              value={formatCurrency(totals.expenses)}
              icon="receipt_long"
              iconBgClass="bg-light-error-container text-light-on-error-container"
              subtext={t('dashboard.totalExpensesHint')}
            />
            <StatCard
              label={t('analytics.totalRevenue')}
              value={formatCurrency(totals.income)}
              icon="payments"
              iconBgClass="bg-light-primary-container text-light-on-primary-container"
              subtext={t('dashboard.totalEarningsHint', { count: transactions.filter((tx) => tx.type === 'income').length })}
            />
            <StatCard
              label={totals.net < 0 ? t('dashboard.netLoss') : t('analytics.netProfit')}
              value={`${totals.net < 0 ? '−' : ''}${formatCurrency(Math.abs(totals.net))}`}
              valueClass={totals.net < 0 ? 'text-light-error' : 'text-light-primary'}
              icon={totals.net < 0 ? 'trending_down' : 'trending_up'}
              iconBgClass="bg-light-primary-container text-light-on-primary-container"
              subtext={t('common.netProfit')}
            />
            <StatCard
              label={t('analytics.profitMargin')}
              value={formatPercent(margin)}
              valueClass={margin < 0 ? 'text-light-error' : 'text-light-primary'}
              icon="percent"
              iconBgClass="bg-light-surface-container-high text-light-on-primary-container"
              subtext={t('analytics.revenueLabel')}
            />
          </section>

          <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
            <FinancialChart data={monthlySeries} />

            <article className="xl:col-span-4 bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-base">
              <header>
                <h3 className="font-headline text-headline-sm text-light-on-surface">
                  {t('analytics.expenseBreakdown')}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {t('analytics.expenseBreakdownSubtitle')}
                </p>
              </header>

              {breakdown.length ? (
                <div className="flex flex-col gap-gutter-md">
                  {breakdown.map((item) => (
                    <div key={item.categoryId} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-body-sm">
                        <span className="font-label text-label-md text-light-on-surface">
                          {t(item.labelKey)}
                        </span>
                        <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                          {formatCurrency(item.amount)} ({formatPercent(item.percent)})
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-light-surface-container-low overflow-hidden">
                        <div
                          className="h-full rounded-full bg-light-secondary"
                          style={{ width: `${Math.min(item.percent, 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title={t('analytics.noData')} icon="pie_chart" />
              )}
            </article>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
            <article className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-base">
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                {t('analytics.cropWise')}
              </h3>
              {cropProfit.length ? (
                <div className="divide-y divide-light-outline-variant">
                  {cropProfit.map((row) => (
                    <div key={row.crop.id} className="py-gutter-md flex items-center justify-between gap-gutter-sm">
                      <div>
                        <p className="font-title text-title-md text-light-on-surface">{row.crop.name}</p>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {t('analytics.investmentLabel')}: {formatCurrency(row.expenses)} ·{' '}
                          {t('analytics.revenueLabel')}: {formatCurrency(row.income)}
                        </p>
                      </div>
                      <span
                        className={`font-label text-label-lg tabular-nums ${
                          row.net < 0 ? 'text-light-error' : 'text-light-primary'
                        }`}
                      >
                        {row.net < 0 ? '−' : '+'}
                        {formatCurrency(Math.abs(row.net))}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title={t('analytics.noData')} icon="eco" />
              )}
            </article>

            <article className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-base">
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                {t('analytics.seasonComparison')}
              </h3>
              <div className="divide-y divide-light-outline-variant">
                {seasonRows.map((row) => (
                  <div key={row.seasonId} className="py-gutter-md flex items-center justify-between gap-gutter-sm">
                    <div>
                      <p className="font-title text-title-md text-light-on-surface">{t(row.labelKey)}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {t('analytics.investmentLabel')}: {formatCurrency(row.investment)} ·{' '}
                        {t('analytics.revenueLabel')}: {formatCurrency(row.revenue)}
                      </p>
                    </div>
                    <span
                      className={`font-label text-label-lg tabular-nums ${
                        row.profit < 0 ? 'text-light-error' : 'text-light-primary'
                      }`}
                    >
                      {row.profit < 0 ? '−' : '+'}
                      {formatCurrency(Math.abs(row.profit))}
                    </span>
                  </div>
                ))}
              </div>
            </article>
          </section>
        </>
      )}
    </>
  );
}
