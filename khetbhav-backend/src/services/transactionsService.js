// Crop Diary domain service.
//
// Expenses and sales are stored in their own tables but exposed through one
// unified transaction shape so the diary UI keeps working. The `type` field is
// what separates them, and the service guarantees the two can never be mixed
// (an expense never carries sale fields and vice-versa).

const { getRepositories } = require('../repositories');
const { newId } = require('../utils/ids');
const ApiError = require('../utils/ApiError');
const { toSafeNumber, roundCurrency, multiplyCurrency } = require('../utils/numbers');
const { TRANSACTION_TYPES, SALE_CATEGORY_ID } = require('../constants');
const finance = require('./financeService');

const { EXPENSE } = TRANSACTION_TYPES;

async function assertCropOwnership(userId, cropId) {
  if (!cropId) return;
  const { crops } = getRepositories();
  const crop = await crops.findById(cropId, { userId });
  if (!crop) throw ApiError.badRequest('The selected crop does not exist for this user.', { cropId });
}

function toApi(record, type) {
  if (!record) return null;
  if (type === 'income') {
    return {
      id: record.id,
      type: 'income',
      cropId: record.cropId || null,
      categoryId: SALE_CATEGORY_ID,
      description: record.description || '',
      amount: roundCurrency(record.amount),
      date: record.txnDate || null,
      quantity: toSafeNumber(record.quantity),
      unit: record.unit || 'qtl',
      pricePerUnit: toSafeNumber(record.pricePerUnit),
      mandi: record.mandi || '',
      buyer: record.buyer || record.mandi || '',
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
  return {
    id: record.id,
    type: 'expense',
    cropId: record.cropId || null,
    categoryId: record.categoryId || 'other',
    description: record.description || '',
    amount: roundCurrency(record.amount),
    date: record.txnDate || null,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

async function loadAll(userId) {
  const { expenses, sales } = getRepositories();
  const [expenseRows, saleRows] = await Promise.all([
    expenses.list({ userId }, { orderBy: 'txnDate', direction: 'desc' }),
    sales.list({ userId }, { orderBy: 'txnDate', direction: 'desc' }),
  ]);
  return [
    ...expenseRows.map((row) => toApi(row, 'expense')),
    ...saleRows.map((row) => toApi(row, 'income')),
  ];
}

function applyFilters(rows, query = {}) {
  let result = rows;
  if (query.type) result = result.filter((row) => row.type === query.type);
  if (query.cropId) result = result.filter((row) => row.cropId === query.cropId);
  if (query.categoryId) result = result.filter((row) => row.categoryId === query.categoryId);
  if (query.from) result = result.filter((row) => (row.date || '') >= query.from);
  if (query.to) result = result.filter((row) => (row.date || '') <= query.to);
  if (query.search) {
    const needle = String(query.search).toLowerCase();
    result = result.filter(
      (row) => (row.description || '').toLowerCase().includes(needle)
        || (row.mandi || '').toLowerCase().includes(needle),
    );
  }
  return result;
}

function sortRows(rows, { sortBy = 'date', direction = 'desc' } = {}) {
  const dir = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const left = a[sortBy] ?? '';
    const right = b[sortBy] ?? '';
    if (left === right) return 0;
    return (left > right ? 1 : -1) * dir;
  });
}

async function list(userId, query = {}) {
  const rows = await loadAll(userId);
  const filtered = applyFilters(rows, query);
  return sortRows(filtered, { sortBy: query.sortBy || 'date', direction: query.direction || 'desc' });
}

async function get(userId, transactionId) {
  const { expenses, sales } = getRepositories();
  const expense = await expenses.findById(transactionId);
  if (expense && expense.userId === userId) return toApi(expense, 'expense');
  const sale = await sales.findById(transactionId);
  if (sale && sale.userId === userId) return toApi(sale, 'income');
  throw ApiError.notFound('Transaction not found.');
}

async function insertExpense(userId, payload) {
  const { expenses } = getRepositories();
  return expenses.insert({
    id: newId(),
    userId,
    cropId: payload.cropId || null,
    categoryId: payload.categoryId || 'other',
    description: String(payload.description ?? '').trim(),
    amount: roundCurrency(toSafeNumber(payload.amount)),
    txnDate: payload.date,
  });
}

async function insertSale(userId, payload) {
  const { sales } = getRepositories();
  const quantity = toSafeNumber(payload.quantity);
  const pricePerUnit = toSafeNumber(payload.pricePerUnit);
  return sales.insert({
    id: newId(),
    userId,
    cropId: payload.cropId || null,
    description: String(payload.description ?? '').trim(),
    quantity,
    unit: payload.unit || 'qtl',
    pricePerUnit,
    amount: multiplyCurrency(quantity, pricePerUnit),
    txnDate: payload.date,
    mandi: String(payload.mandi ?? '').trim(),
    buyer: String(payload.buyer ?? payload.mandi ?? '').trim(),
  });
}

async function create(userId, payload) {
  const type = payload.type === 'income' ? 'income' : EXPENSE;
  await assertCropOwnership(userId, payload.cropId);
  const record = type === 'income'
    ? await insertSale(userId, payload)
    : await insertExpense(userId, payload);
  return toApi(record, type);
}

async function update(userId, transactionId, patch) {
  const { expenses, sales } = getRepositories();
  const expense = await expenses.findById(transactionId);
  const sale = expense ? null : await sales.findById(transactionId);

  const existing = expense && expense.userId === userId ? expense : null;
  const existingSale = sale && sale.userId === userId ? sale : null;
  if (!existing && !existingSale) throw ApiError.notFound('Transaction not found.');

  await assertCropOwnership(userId, patch.cropId);

  const requestedType = patch.type;
  const currentType = existing ? 'expense' : 'income';
  const nextType = requestedType === undefined
    ? currentType
    : (requestedType === 'income' ? 'income' : 'expense');

  // Type change: move the record to the other table so the two can't mix.
  if (nextType !== currentType) {
    const merged = {
      ...(existing || existingSale),
      ...patch,
    };
    await expenses.remove(transactionId, { userId });
    await sales.remove(transactionId, { userId });
    const record = nextType === 'income'
      ? await insertSale(userId, { ...merged, date: merged.txnDate ?? merged.date })
      : await insertExpense(userId, { ...merged, date: merged.txnDate ?? merged.date });
    return toApi(record, nextType);
  }

  if (!existing) {
    const merged = { ...existingSale, ...patch };
    const quantity = merged.quantity !== undefined ? toSafeNumber(merged.quantity) : existingSale.quantity;
    const pricePerUnit = merged.pricePerUnit !== undefined
      ? toSafeNumber(merged.pricePerUnit)
      : existingSale.pricePerUnit;
    const updated = await sales.update(transactionId, {
      cropId: merged.cropId || null,
      description: String(merged.description ?? '').trim(),
      quantity,
      unit: merged.unit || existingSale.unit,
      pricePerUnit,
      amount: multiplyCurrency(quantity, pricePerUnit),
      txnDate: patch.date ?? existingSale.txnDate,
      mandi: String(merged.mandi ?? '').trim(),
      buyer: String(merged.buyer ?? merged.mandi ?? '').trim(),
    }, { userId });
    return toApi(updated, 'income');
  }

  const updated = await expenses.update(transactionId, {
    cropId: patch.cropId !== undefined ? (patch.cropId || null) : existing.cropId,
    categoryId: patch.categoryId ?? existing.categoryId,
    description: patch.description !== undefined ? String(patch.description).trim() : existing.description,
    amount: patch.amount !== undefined ? roundCurrency(toSafeNumber(patch.amount)) : existing.amount,
    txnDate: patch.date ?? existing.txnDate,
  }, { userId });
  return toApi(updated, 'expense');
}

async function remove(userId, transactionId) {
  const { expenses, sales } = getRepositories();
  const expense = await expenses.findById(transactionId);
  if (expense && expense.userId === userId) {
    await expenses.remove(transactionId, { userId });
    return true;
  }
  const sale = await sales.findById(transactionId);
  if (sale && sale.userId === userId) {
    await sales.remove(transactionId, { userId });
    return true;
  }
  throw ApiError.notFound('Transaction not found.');
}

/** Financial summary for the diary (respects the same filters as `list`). */
async function summary(userId, query = {}) {
  const rows = await list(userId, query);
  const totals = finance.computeTotals(rows);
  return {
    ...totals,
    margin: finance.computeProfitMargin(totals.income, totals.net),
    expenseCount: rows.filter((row) => row.type === 'expense').length,
    saleCount: rows.filter((row) => row.type === 'income').length,
  };
}

module.exports = { list, get, create, update, remove, summary };
