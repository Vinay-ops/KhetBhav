// Profit analysis service.
//
// All profit arithmetic lives in financeService so the API is the single
// source of truth. Definitions:
//   Net Profit      = Total Sales - Total Expenses
//   Profit Margin   = (Net Profit / Total Revenue) x 100   (0 when no revenue)
//   Est. Net Earning= Expected Sale Value - Transport Cost - Other Costs
//
// Actual (recorded) figures and estimated figures are returned separately and
// never summed together.

const { loadScope } = require('./dashboardService');
const finance = require('./financeService');
const { toSafeNumber, roundCurrency } = require('../utils/numbers');

async function overview(userId, query = {}) {
  const { crops, transactions } = await loadScope(userId, query);
  const totals = finance.computeTotals(transactions);
  const netProfit = finance.computeNetProfit(totals.income, totals.expenses);
  return {
    filters: { season: query.season || null, from: query.from || null, to: query.to || null },
    actual: {
      totalSales: totals.income,
      totalExpenses: totals.expenses,
      netProfit,
      profitMargin: finance.computeProfitMargin(totals.income, netProfit),
    },
    cropCount: crops.length,
    transactionCount: transactions.length,
  };
}

async function crops(userId, query = {}) {
  const { crops: rows, transactions } = await loadScope(userId, query);
  const profitability = finance.computeCropProfitability(rows, transactions).map((row) => ({
    cropId: row.cropId,
    name: row.crop.name,
    variety: row.crop.variety,
    season: row.crop.season,
    status: row.crop.cultivationStatus,
    areaAcres: toSafeNumber(row.crop.areaAcres),
    income: row.income,
    expenses: row.expenses,
    net: row.net,
    margin: row.margin,
    profitable: row.net >= 0,
  }));
  return { crops: profitability.sort((a, b) => b.net - a.net) };
}

async function expenses(userId, query = {}) {
  const { transactions } = await loadScope(userId, query);
  const breakdown = finance.computeExpenseBreakdown(transactions);
  const total = roundCurrency(breakdown.reduce((sum, row) => sum + row.amount, 0));
  return {
    total,
    breakdown,
    byMonth: finance.computeMonthlySeries(transactions, 6).map((row) => ({
      monthKey: row.key,
      expenses: row.expenses,
    })),
  };
}

async function trends(userId, query = {}) {
  const { transactions } = await loadScope(userId, query);
  return { months: 6, series: finance.computeMonthlySeries(transactions, 6) };
}

async function seasonComparison(userId, query = {}) {
  const { allCrops, allTransactions } = await loadScope(userId, {});
  return { seasons: finance.computeSeasonComparison(allCrops, allTransactions) };
}

/**
 * Per-crop report rows. The web client renders these into a printable report;
 * mobile clients can consume the same JSON.
 */
async function reports(userId, query = {}) {
  const { crops: rows, transactions } = await loadScope(userId, query);
  const profitability = finance.computeCropProfitability(rows, transactions);
  const totals = finance.computeTotals(transactions);

  return {
    generatedAt: new Date().toISOString(),
    filters: { season: query.season || null, from: query.from || null, to: query.to || null },
    summary: {
      totalSales: totals.income,
      totalExpenses: totals.expenses,
      netProfit: totals.net,
      profitMargin: finance.computeProfitMargin(totals.income, totals.net),
      cropCount: rows.length,
      totalAreaAcres: finance.computeTotalArea(rows),
    },
    crops: profitability.map((row) => ({
      cropId: row.cropId,
      name: row.crop.name,
      variety: row.crop.variety,
      season: row.crop.season,
      status: row.crop.cultivationStatus,
      areaAcres: toSafeNumber(row.crop.areaAcres),
      income: row.income,
      expenses: row.expenses,
      net: row.net,
      margin: row.margin,
    })),
  };
}

module.exports = { overview, crops, expenses, trends, seasonComparison, reports };
