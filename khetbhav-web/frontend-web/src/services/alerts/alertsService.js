// Price alerts service.
//
// NOTE: alerts are stored and evaluated locally for now. No real push /
// notification delivery is wired yet — the UI must not claim notifications
// are being delivered until a notification provider is connected.

import { useMockProvider } from '../../config/env';
import { apiClient } from '../api/apiClient';
import { createCollectionStore, createId, simulate } from '../mock/store';
import { ALERT_SEED, ALERT_HISTORY_SEED } from '../mock/mockData';
import { toSafeNumber } from '../../utils/number';

const store = createCollectionStore('alerts', useMockProvider ? ALERT_SEED : []);
const historyStore = createCollectionStore('alertHistory', useMockProvider ? ALERT_HISTORY_SEED : []);

function normalizeAlert(input = {}, existing = {}) {
  const now = new Date().toISOString();
  const merged = { ...existing, ...input };
  return {
    ...merged,
    id: existing.id || input.id || createId('al'),
    cropName: String(merged.cropName ?? '').trim(),
    mandi: String(merged.mandi ?? '').trim(),
    condition: merged.condition === 'below' ? 'below' : 'above',
    targetPrice: toSafeNumber(merged.targetPrice),
    currentPrice: toSafeNumber(merged.currentPrice),
    enabled: merged.enabled ?? true,
    createdAt: existing.createdAt || input.createdAt || now,
    updatedAt: now,
  };
}

const mockProvider = {
  list: () => simulate(() => store.all()),
  listHistory: () => simulate(() => historyStore.all()),
  create: (payload) => simulate(() => store.insert(normalizeAlert(payload))),
  update: (id, patch) =>
    simulate(() => store.update(id, normalizeAlert(patch, store.getById(id) || {}))),
  remove: (id) => simulate(() => store.remove(id)),
};

const httpProvider = {
  list: () => apiClient.get('/alerts'),
  listHistory: () => apiClient.get('/alerts/history'),
  create: (payload) => apiClient.post('/alerts', payload),
  update: (id, patch) => apiClient.put(`/alerts/${id}`, patch),
  remove: (id) => apiClient.delete(`/alerts/${id}`),
};

export const alertsService = useMockProvider ? mockProvider : httpProvider;
export default alertsService;
