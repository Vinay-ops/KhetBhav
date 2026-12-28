import { describe, it, expect } from 'vitest';
import {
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
  convertQuantity,
  normalizePricePerQuintal,
  groupTransactionsByCrop,
  profitVariant,
} from '../finance';
import { roundCurrency, toSafeNumber } from '../number';
import { EXPENSE_CATEGORIES, SEASONS } from '../../constants/app';

const TX = [
  { id: 'a', type: 'expense', cropId: 'c1', categoryId: 'seeds', amount: 5000, date: '2026-07-01' },
  { id: 'b', type: 'expense', cropId: 'c1', categoryId: 'labour', amount: 3000, date: '2026-07-15' },
  { id: 'c', type: 'income', cropId: 'c1', categoryId: 'crop-sale', amount: 20000, date: '2026-08-05' },
  { id: 'd', type: 'expense', cropId: 'c2', categoryId: 'fertilizers', amount: 2000, date: '2026-08-20' },
  { id: 'e', type: 'income', cropId: 'c2', categoryId: 'crop-sale', amount: 1500, date: '2026-09-10' },
];

describe('number helpers', () => {
  it('coerces invalid values to a fallback without producing NaN', () => {
    expect(toSafeNumber('abc')).toBe(0);
    expect(toSafeNumber(null)).toBe(0);
    expect(toSafeNumber(undefined)).toBe(0);
    expect(toSafeNumber('')).toBe(0);
    expect(toSafeNumber('42.5')).toBe(42.5);
    expect(toSafeNumber(NaN)).toBe(0);
  });

  it('rounds currency without floating point drift', () => {
    expect(roundCurrency(0.1 + 0.2)).toBe(0.3);
    expect(roundCurrency(1.005)).toBe(1.01);
  });
});

describe('computeTotals', () => {
  it('splits expenses, income and net correctly', () => {
    const totals = computeTotals(TX);
    expect(totals.expenses).toBe(10000);
    expect(totals.income).toBe(21500);
    expect(totals.net).toBe(11500);
    expect(totals.count).toBe(5);
  });

  it('returns zeros for empty / invalid input', () => {
    expect(computeTotals([])).toEqual({ expenses: 0, income: 0, net: 0, count: 0 });
    expect(computeTotals(null)).toEqual({ expenses: 0, income: 0, net: 0, count: 0 });
  });
});

describe('computeNetProfit / computeProfitMargin', () => {
  it('computes net profit as revenue minus expenses', () => {
    expect(computeNetProfit(21500, 10000)).toBe(11500);
  });

  it('represents negative profit (loss) correctly', () => {
    expect(computeNetProfit(1000, 4000)).toBe(-3000);
  });

  it('treats empty inputs as zero, never NaN', () => {
    expect(computeNetProfit(undefined, null)).toBe(0);
  });

  it('returns a zero margin when revenue is zero', () => {
    expect(computeProfitMargin(0, 500)).toBe(0);
  });

  it('returns a negative margin for a loss', () => {
    expect(computeProfitMargin(1000, -500)).toBe(-50);
  });
});

describe('unit-aware calculations', () => {
  it('converts quantities between compatible units using a kg base', () => {
    expect(convertQuantity(1, 'ton', 'qtl')).toBe(10);
    expect(convertQuantity(100, 'kg', 'qtl')).toBe(1);
    expect(convertQuantity(2, 'qtl', 'kg')).toBe(200);
  });

  it('normalises a price per unit into a price per quintal', () => {
    expect(normalizePricePerQuintal(30, 'kg')).toBe(3000);
    expect(normalizePricePerQuintal(2450, 'qtl')).toBe(2450);
    expect(normalizePricePerQuintal(2450, 'ton')).toBe(245);
  });

  it('prevents NaN when units are unknown', () => {
    expect(convertQuantity(5, 'unknown', 'qtl')).toBe(5);
    expect(normalizePricePerQuintal(100, 'unknown')).toBe(100);
  });
});

describe('mandi estimated earnings', () => {
  it('computes estimated net earnings = gross - transport - other costs', () => {
    const result = computeEstimatedNetEarnings({
      quantity: 10,
      pricePerUnit: 2450,
      transportCostPerUnit: 85,
      otherCosts: 200,
    });
    expect(result.gross).toBe(24500);
    expect(result.transport).toBe(850);
    expect(result.otherCosts).toBe(200);
    expect(result.net).toBe(23450);
  });

  it('returns zeros (not NaN) for empty input', () => {
    const result = computeEstimatedNetEarnings();
    expect(result).toEqual({ gross: 0, transport: 0, otherCosts: 0, net: 0 });
  });

  it('computes the per-quintal mandi net return after transport', () => {
    expect(computeMandiNetReturn({ modalPrice: 2450, transportCostPerQtl: 85 })).toBe(2365);
    expect(computeMandiNetReturn({})).toBe(0);
  });
});

describe('crop financials', () => {
  const crops = [
    { id: 'c1', season: 'kharif', cultivationStatus: 'harvested', areaAcres: 4 },
    { id: 'c2', season: 'rabi', cultivationStatus: 'growing', areaAcres: 2.5 },
  ];

  it('rolls up a single crop', () => {
    const row = computeCropFinancials(crops[0], TX);
    expect(row.expenses).toBe(8000);
    expect(row.income).toBe(20000);
    expect(row.net).toBe(12000);
    expect(row.cropId).toBe('c1');
  });

  it('maps every crop to its financial position', () => {
    const rows = computeCropProfitability(crops, TX);
    expect(rows).toHaveLength(2);
    expect(rows[1].net).toBe(-500);
  });

  it('sums cultivated area', () => {
    expect(computeTotalArea(crops)).toBe(6.5);
    expect(computeTotalArea([])).toBe(0);
  });

  it('groups transactions by crop id', () => {
    const grouped = groupTransactionsByCrop(TX);
    expect(grouped.c1).toHaveLength(3);
    expect(grouped.c2).toHaveLength(2);
  });
});

describe('expense breakdown', () => {
  it('groups expenses by category with percentages', () => {
    const rows = computeExpenseBreakdown(TX, EXPENSE_CATEGORIES);
    const seeds = rows.find((row) => row.categoryId === 'seeds');
    expect(seeds.amount).toBe(5000);
    expect(seeds.percent).toBe(50);
    const totalPercent = rows.reduce((sum, row) => sum + row.percent, 0);
    expect(Math.round(totalPercent)).toBe(100);
  });

  it('excludes categories with no spending', () => {
    const rows = computeExpenseBreakdown(TX, EXPENSE_CATEGORIES);
    expect(rows.some((row) => row.categoryId === 'transportation')).toBe(false);
  });
});

describe('monthly series', () => {
  it('builds a fixed-length window ending at the latest transaction month', () => {
    const series = computeMonthlySeries(TX, 6);
    expect(series).toHaveLength(6);
    const last = series[series.length - 1];
    expect(last.key).toBe('2026-09');
    const august = series.find((row) => row.key === '2026-08');
    expect(august.income).toBe(20000);
    expect(august.expenses).toBe(2000);
  });

  it('handles an empty transaction list without throwing', () => {
    const series = computeMonthlySeries([], 6);
    expect(series).toHaveLength(6);
    expect(series.every((row) => row.income === 0 && row.expenses === 0)).toBe(true);
  });
});

describe('season comparison', () => {
  const crops = [
    { id: 'c1', season: 'kharif' },
    { id: 'c2', season: 'rabi' },
  ];

  it('aggregates investment, revenue and profit per season', () => {
    const rows = computeSeasonComparison(crops, TX, SEASONS);
    const kharif = rows.find((row) => row.seasonId === 'kharif');
    expect(kharif.investment).toBe(8000);
    expect(kharif.revenue).toBe(20000);
    expect(kharif.profit).toBe(12000);
    const zaid = rows.find((row) => row.seasonId === 'zaid');
    expect(zaid.profit).toBe(0);
  });

  it('restricts totals to a single season', () => {
    const totals = computeSeasonTotals(crops, TX, 'rabi');
    expect(totals.expenses).toBe(2000);
    expect(totals.income).toBe(1500);
    expect(totals.net).toBe(-500);
  });
});

describe('profitVariant', () => {
  it('labels profit, loss and breakeven', () => {
    expect(profitVariant(100)).toBe('success');
    expect(profitVariant(-100)).toBe('error');
    expect(profitVariant(0)).toBe('neutral');
  });
});
