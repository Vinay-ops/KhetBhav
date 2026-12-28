import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTranslation } from '../../context/SettingsContext';
import { CHART_COLORS } from '../../constants/app';
import { formatCurrency, formatMonthLabel } from '../../utils/format';
import { EmptyState } from '../common/StateViews';

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded border border-light-outline-variant bg-light-surface-container px-gutter-md py-gutter-sm shadow-md">
      <p className="font-label text-label-md text-light-on-surface mb-1">{label}</p>
      <p className="font-body text-body-sm text-light-primary tabular-nums">
        {formatCurrency(payload[0].value)}
        <span className="text-light-on-surface-variant"> /qtl</span>
      </p>
    </div>
  );
}

/** Six-month modal-price trend for the selected commodity (demonstration data). */
export default function MandiPriceChart({ commodity, data = [], className = '' }) {
  const { t } = useTranslation();

  const chartData = [...data]
    .sort((a, b) => String(a.monthKey).localeCompare(String(b.monthKey)))
    .map((row) => ({ ...row, label: formatMonthLabel(row.monthKey) }));

  return (
    <article
      className={`${className} bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-base`}
    >
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-gutter-sm">
        <div>
          <h3 className="font-headline text-headline-sm text-light-on-surface">{t('mandi.history')}</h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {t('mandi.historyFor', { commodity: commodity || t('common.allCommodities') })}
          </p>
        </div>
        <span className="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-light-warning-container text-light-on-warning-container shrink-0">
          <span className="font-label text-label-sm">{t('common.demoData')}</span>
        </span>
      </header>

      {chartData.length ? (
        <div className="w-full" style={{ height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
              <Line
                type="monotone"
                dataKey="modalPrice"
                stroke={CHART_COLORS.income}
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState title={t('analytics.noData')} icon="show_chart" />
      )}
    </article>
  );
}
