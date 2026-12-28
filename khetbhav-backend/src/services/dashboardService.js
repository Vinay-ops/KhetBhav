// Dashboard aggregation service.
//
// Every figure is derived from the user's own crops and transactions - nothing
// is hardcoded. Optional `season` and `from`/`to` filters narrow the window.

const transactionsService = require('./transactionsService');
const cropsService = require('./cropsService');
const finance = require('./financeService');
const { toSafeNumber } = require('../utils/numbers');

function filterByDate(rows, { from, to } = {}) {
  return rows.filter((row) => {
    if (from && (row.date || '') < from) return false;
    if (to && (row.date || '') > to) return false;
    return true;
  });
}

function filterBySeason(crops, transactions, season) {
  if (!season) return { crops, transactions };
  const scopedCrops = crops.filter((crop) => crop.season === season);
  const cropIds = new Set(scopedCrops.map((crop) => crop.id));
  return { crops: scopedCrops, transactions: transactions.filter((row) => cropIds.has(row.cropId)) };
}

async function loadScope(userId, query = {}) {
  const [crops, transactions] = await Promise.all([
    cropsService.list(userId, {}),
    transactionsService.list(userId, {}),
  ]);
  const bySeason = filterBySeason(crops, transactions, query.season);
  const byDate = {
    crops: bySeason.crops,
    transactions: filterByDate(bySeason.transactions, query),
  };
  return { crops: byDate.crops, transactions: byDate.transactions, allCrops: crops, allTransactions: transactions };
}

async function overview(userId, query = {}) {
  const { crops, transactions } = await loadScope(userId, query);
  const totals = finance.computeTotals(transactions);
  const activeCrops = crops.filter((crop) => crop.cultivationStatus !== 'harvested');
  const profitability = finance.computeCropProfitability(crops, transactions);

  return {
    generatedAt: new Date().toISOString(),
    filters: { season: query.season || null, from: query.from || null, to: query.to || null },
    totals: {
      income: totals.income,
      expenses: totals.expenses,
      netProfit: totals.net,
      margin: finance.computeProfitMargin(totals.income, totals.net),
    },
    crops: {
      total: crops.length,
      active: activeCrops.length,
      totalAreaAcres: finance.computeTotalArea(crops),
      harvested: crops.filter((crop) => crop.cultivationStatus === 'harvested').length,
    },
    transactionCounts: {
      total: transactions.length,
      expenses: transactions.filter((row) => row.type === 'expense').length,
      sales: transactions.filter((row) => row.type === 'income').length,
    },
    topCrops: [...profitability]
      .sort((a, b) => b.net - a.net)
      .slice(0, 5)
      .map((row) => ({
        cropId: row.cropId,
        name: row.crop.name,
        season: row.crop.season,
        income: row.income,
        expenses: row.expenses,
        net: row.net,
        margin: row.margin,
      })),
  };
}

async function transactions(userId, query = {}) {
  const { transactions: rows } = await loadScope(userId, query);
  const sorted = [...rows].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const limit = Math.min(200, Math.max(1, toSafeNumber(query.limit, 10)));
  return {
    totals: finance.computeTotals(sorted),
    recent: sorted.slice(0, limit),
    count: sorted.length,
  };
}

async function crops(userId, query = {}) {
  const { crops: rows, transactions: tx } = await loadScope(userId, query);
  const profitability = finance.computeCropProfitability(rows, tx);
  return {
    summary: await cropsService.summary(userId),
    crops: profitability.map((row) => ({
      ...row.crop,
      financials: { income: row.income, expenses: row.expenses, net: row.net, margin: row.margin },
    })),
  };
}

async function financialPerformance(userId, query = {}) {
  const { crops: rows, transactions: tx, allCrops, allTransactions } = await loadScope(userId, query);
  const totals = finance.computeTotals(tx);
  return {
    period: { season: query.season || null, from: query.from || null, to: query.to || null },
    totals: {
      income: totals.income,
      expenses: totals.expenses,
      netProfit: totals.net,
      margin: finance.computeProfitMargin(totals.income, totals.net),
    },
    monthlySeries: finance.computeMonthlySeries(tx, 6),
    expenseBreakdown: finance.computeExpenseBreakdown(tx),
    seasonComparison: finance.computeSeasonComparison(allCrops, allTransactions),
    totalAreaAcres: finance.computeTotalArea(rows),
  };
}

module.exports = { overview, transactions, crops, financialPerformance, loadScope };
