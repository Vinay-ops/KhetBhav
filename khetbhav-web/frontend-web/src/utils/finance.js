// Financial calculation utilities.
//
// Everything money-related lives here so it can be unit tested in isolation
// and reused across dashboard, diary, analytics and mandi comparison screens.
// All functions are defensive: empty / invalid inputs resolve to 0 rather
// than NaN, and negative results (losses) are preserved as-is.

import { toSafeNumber, roundCurrency, sumBy } from './number';
import { parseDate, toMonthKey } from './format';
import { UNITS, DEFAULT_UNIT } from '../constants/app';

/** Resolve a unit descriptor by id (falls back to the default unit). */
export function getUnit(unitId) {
  return UNITS.find((u) => u.id === unitId) || UNITS.find((u) => u.id === DEFAULT_UNIT);
}

/**
 * Convert a quantity from one unit to another using a kilogram base.
 * If either unit is unknown the value is returned unchanged.
 */
export function convertQuantity(value, fromUnitId, toUnitId) {
  const from = getUnit(fromUnitId);
  const to = getUnit(toUnitId);
  if (!from || !to) return toSafeNumber(value);
  return roundCurrency((toSafeNumber(value) * from.toKg) / to.toKg);
}

/**
 * Normalise a price that is expressed "per unit" into a price per quintal so
 * mandi rates (always quoted per quintal) can be compared with a farmer's
 * own listing regardless of the unit they used.
 */
export function normalizePricePerQuintal(pricePerUnit, unitId) {
  const unit = getUnit(unitId);
  if (!unit) return roundCurrency(pricePerUnit);
  const perKg = toSafeNumber(pricePerUnit) / unit.toKg;
  return roundCurrency(perKg * 100);
}

/**
 * Sum expenses, income and net for a list of transactions.
 * @returns {{expenses:number, income:number, net:number, count:number}}
 */
export function computeTotals(transactions = []) {
  const list = Array.isArray(transactions) ? transactions : [];
  const expenses = roundCurrency(
    sumBy(list.filter((t) => t.type === 'expense'), (t) => toSafeNumber(t.amount))
  );
  const income = roundCurrency(
    sumBy(list.filter((t) => t.type === 'income'), (t) => toSafeNumber(t.amount))
  );
  return { expenses, income, net: roundCurrency(income - expenses), count: list.length };
}

export function computeNetProfit(revenue, expenses) {
  return roundCurrency(toSafeNumber(revenue) - toSafeNumber(expenses));
}

/** Profit margin as a percentage of revenue. Returns 0 when revenue is 0. */
export function computeProfitMargin(revenue, profit) {
  const r = toSafeNumber(revenue);
  if (r === 0) return 0;
  return roundCurrency((toSafeNumber(profit) / r) * 100);
}

/** Financial roll-up for a single crop. */
export function computeCropFinancials(crop, transactions = []) {
  const cropTx = (transactions || []).filter((t) => t.cropId === crop?.id);
  const totals = computeTotals(cropTx);
  return {
    ...totals,
    cropId: crop?.id,
    margin: computeProfitMargin(totals.income, totals.net),
  };
}

/** Map every crop to its financial position. */
export function computeCropProfitability(crops = [], transactions = []) {
  return (crops || []).map((crop) => ({
    crop,
    ...computeCropFinancials(crop, transactions),
  }));
}

/**
 * Expense distribution grouped by category.
 * @param transactions expense + income list
 * @param categories   category descriptors ({id, labelKey})
 */
export function computeExpenseBreakdown(transactions = [], categories = []) {
  const expenseTx = (transactions || []).filter((t) => t.type === 'expense');
  const total = roundCurrency(sumBy(expenseTx, (t) => toSafeNumber(t.amount)));
  return categories
    .map((category) => {
      const amount = roundCurrency(
        sumBy(
          expenseTx.filter((t) => t.categoryId === category.id),
          (t) => toSafeNumber(t.amount)
        )
      );
      return {
        categoryId: category.id,
        labelKey: category.labelKey,
        icon: category.icon,
        amount,
        percent: total > 0 ? roundCurrency((amount / total) * 100) : 0,
      };
    })
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

/** Build the most recent `count` month buckets ending at `endDate`. */
export function listRecentMonths(endDate, count = 6) {
  const end = parseDate(endDate) || new Date();
  const months = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(end.getFullYear(), end.getMonth() - i, 1);
    const month = d.getMonth() + 1;
    months.push({
      key: `${d.getFullYear()}-${String(month).padStart(2, '0')}`,
      year: d.getFullYear(),
      month,
    });
  }
  return months;
}

/**
 * Monthly income / expense / profit series for charts.
 * Uses the most recent transactions to decide the visible window.
 */
export function computeMonthlySeries(transactions = [], count = 6) {
  const list = Array.isArray(transactions) ? transactions : [];
  const latest = list
    .map((t) => parseDate(t.date))
    .filter(Boolean)
    .sort((a, b) => b - a)[0];
  const months = listRecentMonths(latest, count);

  return months.map((bucket) => {
    const inMonth = list.filter((t) => toMonthKey(t.date) === bucket.key);
    const totals = computeTotals(inMonth);
    return {
      ...bucket,
      income: totals.income,
      expenses: totals.expenses,
      profit: totals.net,
    };
  });
}

/**
 * Season roll-up comparing investment, revenue and profit.
 * @param crops        crop list ({id, season})
 * @param transactions transaction list ({cropId, type, amount})
 * @param seasons      season descriptors ({id, labelKey})
 */
export function computeSeasonComparison(crops = [], transactions = [], seasons = []) {
  return (seasons || []).map((season) => {
    const seasonCrops = (crops || []).filter((c) => c.season === season.id);
    const cropIds = new Set(seasonCrops.map((c) => c.id));
    const seasonTx = (transactions || []).filter((t) => cropIds.has(t.cropId));
    const totals = computeTotals(seasonTx);
    return {
      seasonId: season.id,
      labelKey: season.labelKey,
      cropCount: seasonCrops.length,
      investment: totals.expenses,
      revenue: totals.income,
      profit: totals.net,
      margin: computeProfitMargin(totals.income, totals.net),
    };
  });
}

/** Totals restricted to crops belonging to a single season type. */
export function computeSeasonTotals(crops = [], transactions = [], seasonId) {
  const seasonCrops = (crops || []).filter((c) => c.season === seasonId);
  const cropIds = new Set(seasonCrops.map((c) => c.id));
  const seasonTx = (transactions || []).filter((t) => cropIds.has(t.cropId));
  const totals = computeTotals(seasonTx);
  return {
    ...totals,
    margin: computeProfitMargin(totals.income, totals.net),
    activeCrops: seasonCrops.filter((c) => c.cultivationStatus !== 'harvested').length,
    crops: seasonCrops,
  };
}

/** Total cultivated area in acres for a crop list. */
export function computeTotalArea(crops = []) {
  return roundCurrency(sumBy(crops, (c) => toSafeNumber(c.areaAcres)));
}

/**
 * Estimated net earnings for selling a quantity to a mandi.
 * Quantity and `pricePerUnit` MUST be expressed in the same unit — callers
 * normalise via `convertQuantity` when they differ.
 *
 * Estimated Net Earnings = Expected Sale Value − Transport − Other Selling Costs
 */
export function computeEstimatedNetEarnings({
  quantity = 0,
  pricePerUnit = 0,
  transportCostPerUnit = 0,
  otherCosts = 0,
} = {}) {
  const qty = toSafeNumber(quantity);
  const gross = roundCurrency(qty * toSafeNumber(pricePerUnit));
  const transport = roundCurrency(qty * toSafeNumber(transportCostPerUnit));
  const other = roundCurrency(otherCosts);
  return {
    gross,
    transport,
    otherCosts: other,
    net: roundCurrency(gross - transport - other),
  };
}

/** Net return per quintal at a mandi after transport. */
export function computeMandiNetReturn({ modalPrice, transportCostPerQtl = 0 } = {}) {
  return roundCurrency(toSafeNumber(modalPrice) - toSafeNumber(transportCostPerQtl));
}

/** Group transactions by cropId. */
export function groupTransactionsByCrop(transactions = []) {
  return (transactions || []).reduce((acc, tx) => {
    const key = tx.cropId || 'unassigned';
    if (!acc[key]) acc[key] = [];
    acc[key].push(tx);
    return acc;
  }, {});
}

/** Profit/loss label descriptor used by UI badges. */
export function profitVariant(value) {
  const n = toSafeNumber(value);
  if (n > 0) return 'success';
  if (n < 0) return 'error';
  return 'neutral';
}
