import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTranslation } from '../context/SettingsContext';
import { CHART_COLORS } from '../constants/app';
import { formatMonthLabel, formatCurrency } from '../utils/format';
import { EmptyState } from './common/StateViews';

const LEGEND = [
  { key: 'income', color: CHART_COLORS.income, labelKey: 'dashboard.totalEarnings' },
  { key: 'expenses', color: CHART_COLORS.expenses, labelKey: 'dashboard.totalExpenses' },
  { key: 'profit', color: CHART_COLORS.profit, labelKey: 'common.netProfit' },
];

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded border border-light-outline-variant bg-light-surface-container px-gutter-md py-gutter-sm shadow-md">
      <p className="font-label text-label-md text-light-on-surface mb-1">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="font-body text-body-sm tabular-nums" style={{ color: entry.color }}>
          {entry.name}: {formatCurrency(entry.value)}
        </p>
      ))}
    </div>
  );
}

/** Monthly earnings / expenses / net profit chart driven by real transactions. */
export default function FinancialChart({ data = [], className = 'xl:col-span-8' }) {
  const { t } = useTranslation();

  const chartData = data.map((row) => ({
    ...row,
    label: formatMonthLabel(row.key),
  }));

  const hasData = chartData.some((row) => row.income || row.expenses);

  return (
    <article
      className={`${className} bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-base`}
    >
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <div>
          <h3 className="font-headline text-headline-sm text-light-on-surface">
            {t('dashboard.performanceTitle')}
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {t('dashboard.performanceSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-base">
          {LEGEND.map((item) => (
            <div key={item.key} className="flex items-center gap-gutter-xs">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <span className="font-label text-label-md text-light-on-surface">{t(item.labelKey)}</span>
            </div>
          ))}
        </div>
      </header>

      {hasData ? (
        <div className="w-full" style={{ height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#E5E7EB" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: '#6B7280', fontFamily: 'Instrument Sans, sans-serif' }}
                axisLine={{ stroke: '#E5E7EB' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: '#6B7280', fontFamily: 'Instrument Sans, sans-serif' }}
                axisLine={false}
                tickLine={false}
                width={64}
                tickFormatter={(value) => formatCurrency(value, { maximumFractionDigits: 0 })}
              />
              <Tooltip content={<ChartTooltip />} />
              <Area
                type="monotone"
                dataKey="income"
                name={t('dashboard.totalEarnings')}
                stroke={CHART_COLORS.income}
                fill={CHART_COLORS.income}
                fillOpacity={0.14}
                strokeWidth={2.5}
              />
              <Line
                type="monotone"
                dataKey="expenses"
                name={t('dashboard.totalExpenses')}
                stroke={CHART_COLORS.expenses}
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="profit"
                name={t('common.netProfit')}
                stroke={CHART_COLORS.profit}
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState title={t('dashboard.noTransactions')} icon="show_chart" />
      )}
    </article>
  );
}
