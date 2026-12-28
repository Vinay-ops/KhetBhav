import { Link } from 'react-router-dom';
import { useTranslation } from '../context/SettingsContext';
import { formatCurrency, formatDate } from '../utils/format';
import { ROUTES } from '../routes/paths';

function categoryLabel(tx, t) {
  if (tx.type === 'income') return t('expenseCategory.cropSale');
  return t(`expenseCategory.${tx.categoryId}`);
}

/**
 * Transaction ledger table. Renders action buttons only when handlers are
 * supplied so the same component serves the dashboard (read-only) and the
 * diary page (editable).
 */
export default function TransactionsTable({
  transactions = [],
  crops = [],
  onEdit,
  onDelete,
  limit,
  showViewAll = false,
  title,
  subtitle,
  emptyTitle,
  emptyHint,
}) {
  const { t } = useTranslation();
  const rows = typeof limit === 'number' ? transactions.slice(0, limit) : transactions;
  const showActions = Boolean(onEdit || onDelete);

  const cropName = (cropId) => crops.find((crop) => crop.id === cropId)?.name || '—';

  return (
    <section aria-labelledby="recent-transactions-heading" className="flex flex-col gap-gutter-base">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <div>
          <h3
            id="recent-transactions-heading"
            className="font-headline text-headline-md text-light-on-surface"
          >
            {title || t('dashboard.recentTransactions')}
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {subtitle || t('dashboard.recentTransactionsSubtitle')}
          </p>
        </div>
        {showViewAll && (
          <Link
            to={ROUTES.diary}
            className="inline-flex items-center gap-gutter-xs text-light-primary hover:text-light-on-secondary-container font-label text-label-lg"
          >
            <span>{t('dashboard.viewFullDiary')}</span>
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        )}
      </div>

      <div className="w-full overflow-x-auto bg-light-surface-container border border-light-outline-variant rounded-md shadow-sm">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
              <th scope="col" className="py-gutter-md px-gutter-base text-light-on-surface">
                <span className="font-label text-label-md">{t('common.description')}</span>
              </th>
              <th scope="col" className="py-gutter-md px-gutter-base text-light-on-surface">
                <span className="font-label text-label-md">{t('common.crop')}</span>
              </th>
              <th scope="col" className="py-gutter-md px-gutter-base text-light-on-surface">
                <span className="font-label text-label-md">{t('common.category')}</span>
              </th>
              <th scope="col" className="py-gutter-md px-gutter-base text-light-on-surface">
                <span className="font-label text-label-md">{t('common.date')}</span>
              </th>
              <th scope="col" className="py-gutter-md px-gutter-base text-light-on-surface">
                <span className="font-label text-label-md">{t('common.type')}</span>
              </th>
              <th scope="col" className="py-gutter-md px-gutter-base text-right text-light-on-surface">
                <span className="font-label text-label-md">{t('common.amount')}</span>
              </th>
              {showActions && (
                <th scope="col" className="py-gutter-md px-gutter-base text-right text-light-on-surface">
                  <span className="font-label text-label-md">{t('common.actions')}</span>
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-light-outline-variant">
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={showActions ? 7 : 6}
                  className="py-gutter-xl px-gutter-base text-center font-body text-body-md text-light-on-surface-variant"
                >
                  {emptyTitle || t('dashboard.noTransactions')}
                  {emptyHint && <span className="block mt-1 text-body-sm">{emptyHint}</span>}
                </td>
              </tr>
            )}

            {rows.map((tx) => {
              const isIncome = tx.type === 'income';
              return (
                <tr
                  key={tx.id}
                  className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                >
                  <td className="py-gutter-md px-gutter-base text-light-on-surface">
                    <span className="font-title text-title-md">{tx.description}</span>
                  </td>
                  <td className="py-gutter-md px-gutter-base text-light-on-surface">
                    <span className="font-body text-body-md">{cropName(tx.cropId)}</span>
                  </td>
                  <td className="py-gutter-md px-gutter-base text-light-on-surface-variant">
                    <span className="font-body text-body-sm">{categoryLabel(tx, t)}</span>
                  </td>
                  <td className="py-gutter-md px-gutter-base text-light-on-surface-variant tabular-nums">
                    <span className="font-body text-body-sm">{formatDate(tx.date)}</span>
                  </td>
                  <td className="py-gutter-md px-gutter-base">
                    <span
                      className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full ${
                        isIncome
                          ? 'bg-light-primary-container text-light-on-primary-container'
                          : 'bg-light-error-container text-light-on-error-container'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isIncome ? 'bg-light-secondary' : 'bg-light-error'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="font-label text-label-sm">
                        {isIncome ? t('common.income') : t('common.expense')}
                      </span>
                    </span>
                  </td>
                  <td
                    className={`py-gutter-md px-gutter-base text-right tabular-nums ${
                      isIncome ? 'text-light-primary' : 'text-light-error'
                    }`}
                  >
                    <span className="font-label text-label-lg">
                      {isIncome ? '+' : '−'}
                      {formatCurrency(tx.amount)}
                    </span>
                  </td>
                  {showActions && (
                    <td className="py-gutter-md px-gutter-base">
                      <div className="flex items-center justify-end gap-gutter-xs">
                        {onEdit && (
                          <button
                            type="button"
                            onClick={() => onEdit(tx)}
                            aria-label={`${t('common.edit')} ${tx.description}`}
                            className="p-gutter-xs rounded text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
                              edit
                            </span>
                          </button>
                        )}
                        {onDelete && (
                          <button
                            type="button"
                            onClick={() => onDelete(tx)}
                            aria-label={`${t('common.delete')} ${tx.description}`}
                            className="p-gutter-xs rounded text-light-on-surface-variant hover:text-light-error cursor-pointer"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
                              delete
                            </span>
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
