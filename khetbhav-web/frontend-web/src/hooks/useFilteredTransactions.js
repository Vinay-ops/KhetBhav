import { useMemo } from 'react';

/**
 * Filter a transaction list by crop, category, free-text search and date range.
 * Kept in a hook so the diary page and the dashboard share identical logic.
 *
 * @param {Array}  transactions
 * @param {Object} filters { cropId, categoryId, search, from, to }
 */
export function useFilteredTransactions(transactions = [], filters = {}) {
  const { cropId = 'all', categoryId = 'all', search = '', from = '', to = '' } = filters;

  return useMemo(() => {
    const query = String(search).trim().toLowerCase();
    const fromTime = from ? new Date(from).getTime() : null;
    const toTime = to ? new Date(to).getTime() : null;

    return (transactions || []).filter((tx) => {
      if (cropId !== 'all' && tx.cropId !== cropId) return false;
      if (categoryId !== 'all' && tx.categoryId !== categoryId) return false;

      if (query) {
        const haystack = `${tx.description} ${tx.mandi || ''} ${tx.buyer || ''}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      if (fromTime || toTime) {
        const time = new Date(tx.date).getTime();
        if (Number.isNaN(time)) return false;
        if (fromTime && time < fromTime) return false;
        if (toTime && time > toTime) return false;
      }

      return true;
    });
  }, [transactions, cropId, categoryId, search, from, to]);
}

export default useFilteredTransactions;
