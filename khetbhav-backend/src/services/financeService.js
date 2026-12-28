// Canonical financial calculations.
//
// This is the single backend home for money maths so the Express API returns
// authoritative figures (net profit, margin, estimated net earnings) rather
// than leaving them to each client. Formulas mirror frontend-web
// src/utils/finance.js so web and mobile agree.

const {
  toSafeNumber, roundCurrency, multiplyCurrency, sumBy, convertQuantity,
} = require('../utils/numbers');
const { UNITS, EXPENSE_CATEGORIES, SEASONS } = require('../constants');

const CATEGORY_LABELS = {
  seeds: 'Seeds',
  fertilizers: 'Fertilizers',
  pesticides: 'Pesticides',
  labour: 'Labour',
  irrigation: 'Irrigation',
  machinery: 'Machinery',
  transportation: 'Transportation',
  other: 'Other',
};

function monthKey(dateString) {
  const value = String(dateString || '');
  return value.length >= 7 ? value.slice(0, 7) : null;
}

/** Sum expenses, income and net for a transaction list. */
function computeTotals(transactions = []) {
  const list = Array.isArray(transactions) ? transactions : [];
  const expenses = roundCurrency(
    sumBy(list.filter((t) => t.type === 'expense'), (t) => toSafeNumber(t.amount)),
  );
  const income = roundCurrency(
    sumBy(list.filter((t) => t.type === 'income'), (t) => toSafeNumber(t.amount)),
  );
  return { expenses, income, net: roundCurrency(income - expenses), count: list.length };
}

/** Net Profit = Total Sales - Total Expenses */
function computeNetProfit(revenue, expenses) {
  return roundCurrency(toSafeNumber(revenue) - toSafeNumber(expenses));
}

/** Profit Margin = (Net Profit / Total Revenue) x 100. Zero revenue -> 0. */
function computeProfitMargin(revenue, profit) {
  const r = toSafeNumber(revenue);
  if (r === 0) return 0;
  return roundCurrency((toSafeNumber(profit) / r) * 100);
}

/** Normalise a price expressed "per unit" into a price per quintal. */
function normalizePricePerQuintal(pricePerUnit, unitId) {
  const factor = UNITS[unitId] ?? UNITS.qtl;
  const perKg = toSafeNumber(pricePerUnit) / factor;
  return roundCurrency(perKg * 100);
}

/** Financial roll-up for a single crop. */
function computeCropFinancials(crop, transactions = []) {
  const cropTx = (transactions || []).filter((t) => t.cropId === crop?.id);
  const totals = computeTotals(cropTx);
  return {
    ...totals,
    cropId: crop?.id,
    margin: computeProfitMargin(totals.income, totals.net),
  };
}

function computeCropProfitability(crops = [], transactions = []) {
  return (crops || []).map((crop) => ({ crop, ...computeCropFinancials(crop, transactions) }));
}

/** Expense distribution grouped by category (descending). */
function computeExpenseBreakdown(transactions = []) {
  const expenseTx = (transactions || []).filter((t) => t.type === 'expense');
  const total = roundCurrency(sumBy(expenseTx, (t) => toSafeNumber(t.amount)));
  return EXPENSE_CATEGORIES
    .map((categoryId) => {
      const amount = roundCurrency(
        sumBy(expenseTx.filter((t) => t.categoryId === categoryId), (t) => toSafeNumber(t.amount)),
      );
      return {
        categoryId,
        label: CATEGORY_LABELS[categoryId] || categoryId,
        amount,
        percent: total > 0 ? roundCurrency((amount / total) * 100) : 0,
      };
    })
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

function listRecentMonths(endDate, count = 6) {
  const end = endDate ? new Date(endDate) : new Date();
  const base = Number.isNaN(end.getTime()) ? new Date() : end;
  const months = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    const month = d.getMonth() + 1;
    months.push({ key: `${d.getFullYear()}-${String(month).padStart(2, '0')}`, year: d.getFullYear(), month });
  }
  return months;
}

/** Monthly income / expense / profit series for charts. */
function computeMonthlySeries(transactions = [], count = 6) {
  const list = Array.isArray(transactions) ? transactions : [];
  const latest = list
    .map((t) => (t.date ? new Date(t.date) : null))
    .filter((d) => d && !Number.isNaN(d.getTime()))
    .sort((a, b) => b - a)[0];
  const months = listRecentMonths(latest, count);

  return months.map((bucket) => {
    const inMonth = list.filter((t) => monthKey(t.date) === bucket.key);
    const totals = computeTotals(inMonth);
    return { ...bucket, income: totals.income, expenses: totals.expenses, profit: totals.net };
  });
}

/** Season roll-up comparing investment, revenue and profit. */
function computeSeasonComparison(crops = [], transactions = []) {
  return SEASONS.map((seasonId) => {
    const seasonCrops = (crops || []).filter((c) => c.season === seasonId);
    const cropIds = new Set(seasonCrops.map((c) => c.id));
    const seasonTx = (transactions || []).filter((t) => cropIds.has(t.cropId));
    const totals = computeTotals(seasonTx);
    return {
      seasonId,
      cropCount: seasonCrops.length,
      areaAcres: roundCurrency(sumBy(seasonCrops, (c) => toSafeNumber(c.areaAcres))),
      investment: totals.expenses,
      revenue: totals.income,
      profit: totals.net,
      margin: computeProfitMargin(totals.income, totals.net),
    };
  });
}

/** Totals restricted to crops belonging to a single season type. */
function computeSeasonTotals(crops = [], transactions = [], seasonId) {
  const seasonCrops = (crops || []).filter((c) => c.season === seasonId);
  const cropIds = new Set(seasonCrops.map((c) => c.id));
  const seasonTx = (transactions || []).filter((t) => cropIds.has(t.cropId));
  const totals = computeTotals(seasonTx);
  return {
    ...totals,
    margin: computeProfitMargin(totals.income, totals.net),
    activeCrops: seasonCrops.filter((c) => c.cultivationStatus !== 'harvested').length,
    cropCount: seasonCrops.length,
    areaAcres: roundCurrency(sumBy(seasonCrops, (c) => toSafeNumber(c.areaAcres))),
  };
}

function computeTotalArea(crops = []) {
  return roundCurrency(sumBy(crops, (c) => toSafeNumber(c.areaAcres)));
}

/**
 * Estimated Net Earnings = Expected Sale Value - Transport Cost - Other Costs.
 * Quantity and pricePerUnit must already share the same unit.
 */
function computeEstimatedNetEarnings({
  quantity = 0, pricePerUnit = 0, transportCostPerUnit = 0, otherCosts = 0,
} = {}) {
  const qty = toSafeNumber(quantity);
  const gross = roundCurrency(qty * toSafeNumber(pricePerUnit));
  const transport = roundCurrency(qty * toSafeNumber(transportCostPerUnit));
  const other = roundCurrency(otherCosts);
  return { gross, transport, otherCosts: other, net: roundCurrency(gross - transport - other) };
}

/** Net return per quintal at a mandi after transport. */
function computeMandiNetReturn({ modalPrice, transportCostPerQtl = 0 } = {}) {
  return roundCurrency(toSafeNumber(modalPrice) - toSafeNumber(transportCostPerQtl));
}

module.exports = {
  computeTotals,
  computeNetProfit,
  computeProfitMargin,
  computeCropFinancials,
  computeCropProfitability,
  computeExpenseBreakdown,
  computeMonthlySeries,
  computeSeasonComparison,
  computeSeasonTotals,
  computeTotalArea,
  computeEstimatedNetEarnings,
  computeMandiNetReturn,
  normalizePricePerQuintal,
  convertQuantity,
  multiplyCurrency,
};
