// Mandi price service — comparison rates, demonstration price history and
// manually-entered prices. Rate records are explicitly flagged with
// `isDemonstration` so the UI can distinguish sample data from user entries.

import { useMockProvider } from '../../config/env';
import { apiClient } from '../api/apiClient';
import { createCollectionStore, createId, simulate } from '../mock/store';
import { MANDI_SEED, MANDI_HISTORY_SEED } from '../mock/mockData';
import { toSafeNumber } from '../../utils/number';

const store = createCollectionStore('mandi', useMockProvider ? MANDI_SEED : []);
const historyStore = createCollectionStore('mandiHistory', useMockProvider ? MANDI_HISTORY_SEED : []);

function normalizeRate(input = {}, existing = {}) {
  const now = new Date().toISOString();
  const merged = { ...existing, ...input };
  const modal = toSafeNumber(merged.modalPrice);
  return {
    ...merged,
    id: existing.id || input.id || createId('m'),
    mandi: String(merged.mandi ?? '').trim(),
    commodity: merged.commodity || 'Onion',
    variety: String(merged.variety ?? 'Local').trim(),
    district: merged.district || 'Nashik',
    state: merged.state || 'Maharashtra',
    distanceKm: toSafeNumber(merged.distanceKm, 15),
    minPrice: toSafeNumber(merged.minPrice) || Math.round(modal * 0.9),
    maxPrice: toSafeNumber(merged.maxPrice) || Math.round(modal * 1.1),
    modalPrice: modal,
    transportCostPerQtl: toSafeNumber(merged.transportCostPerQtl, 50),
    updatedDate: merged.updatedDate || now.slice(0, 10),
    isDemonstration: merged.isDemonstration ?? false,
    source: merged.source || 'Manual entry',
  };
}

const mockProvider = {
  list: () => simulate(() => store.all()),
  listHistory: (commodity) =>
    simulate(() =>
      commodity
        ? historyStore.filter((row) => row.commodity === commodity)
        : historyStore.all()
    ),
  create: (payload) =>
    simulate(() =>
      store.insert(
        normalizeRate({ ...payload, isDemonstration: false, source: 'Manual entry' })
      )
    ),
  update: (id, patch) =>
    simulate(() => store.update(id, normalizeRate(patch, store.getById(id) || {}))),
  remove: (id) => simulate(() => store.remove(id)),
};

const httpProvider = {
  list: () => apiClient.get('/mandi/rates'),
  listHistory: (commodity) =>
    apiClient.get(`/mandi/history${commodity ? `?commodity=${encodeURIComponent(commodity)}` : ''}`),
  create: (payload) => apiClient.post('/mandi/rates', payload),
  update: (id, patch) => apiClient.put(`/mandi/rates/${id}`, patch),
  remove: (id) => apiClient.delete(`/mandi/rates/${id}`),
};

export const mandiService = useMockProvider ? mockProvider : httpProvider;
export default mandiService;
