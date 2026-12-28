// Crop Diary (transactions) service — expenses and crop sales.

import { useMockProvider } from '../../config/env';
import { apiClient } from '../api/apiClient';
import { createCollectionStore, createId, simulate } from '../mock/store';
import { TRANSACTION_SEED } from '../mock/mockData';
import { toSafeNumber, roundCurrency, multiplyCurrency } from '../../utils/number';

const store = createCollectionStore('transactions', useMockProvider ? TRANSACTION_SEED : []);

/**
 * Normalise a transaction.
 * For sales the total `amount` is always derived from quantity × pricePerUnit
 * so the ledger can never drift out of sync with the entered figures.
 */
export function normalizeTransaction(input = {}, existing = {}) {
  const now = new Date().toISOString();
  const merged = { ...existing, ...input };
  const type = merged.type === 'income' ? 'income' : 'expense';

  let amount;
  if (type === 'income' && merged.quantity !== undefined && merged.pricePerUnit !== undefined) {
    amount = multiplyCurrency(merged.quantity, merged.pricePerUnit);
  } else {
    amount = roundCurrency(toSafeNumber(merged.amount));
  }

  const normalized = {
    ...merged,
    id: existing.id || input.id || createId('tx'),
    type,
    amount,
    categoryId: type === 'income' ? 'crop-sale' : merged.categoryId || 'other',
    description: String(merged.description ?? '').trim(),
    createdAt: existing.createdAt || input.createdAt || now,
    updatedAt: now,
  };

  if (type === 'income') {
    normalized.quantity = toSafeNumber(merged.quantity);
    normalized.pricePerUnit = toSafeNumber(merged.pricePerUnit);
    normalized.unit = merged.unit || 'qtl';
    normalized.mandi = String(merged.mandi ?? '').trim();
    normalized.buyer = String(merged.buyer ?? merged.mandi ?? '').trim();
  } else {
    delete normalized.quantity;
    delete normalized.pricePerUnit;
    delete normalized.unit;
    delete normalized.mandi;
    delete normalized.buyer;
  }

  return normalized;
}

const mockProvider = {
  list: () => simulate(() => store.all()),
  get: (id) => simulate(() => store.getById(id)),
  create: (payload) => simulate(() => store.insert(normalizeTransaction(payload))),
  update: (id, patch) =>
    simulate(() => store.update(id, normalizeTransaction(patch, store.getById(id) || {}))),
  remove: (id) => simulate(() => store.remove(id)),
};

const httpProvider = {
  list: () => apiClient.get('/transactions'),
  get: (id) => apiClient.get(`/transactions/${id}`),
  create: (payload) => apiClient.post('/transactions', payload),
  update: (id, patch) => apiClient.put(`/transactions/${id}`, patch),
  remove: (id) => apiClient.delete(`/transactions/${id}`),
};

export const diaryService = useMockProvider ? mockProvider : httpProvider;
export default diaryService;
