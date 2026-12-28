// Crops service.
//
// Components never import mock data — they call this service. The provider is
// selected from env config, so switching VITE_DATA_PROVIDER=http makes every
// call below hit the Express API through the shared apiClient.

import { useMockProvider } from '../../config/env';
import { apiClient } from '../api/apiClient';
import { createCollectionStore, createId, simulate } from '../mock/store';
import { CROP_SEED } from '../mock/mockData';
import { toSafeNumber } from '../../utils/number';

// Sample records are only ever loaded for the isolated mock provider; the
// running application uses the HTTP provider and starts from real API data.
const store = createCollectionStore('crops', useMockProvider ? CROP_SEED : []);

function normalizeCrop(input = {}, existing = {}) {
  const now = new Date().toISOString();
  const merged = { ...existing, ...input };
  return {
    ...merged,
    id: existing.id || input.id || createId('crop'),
    name: String(merged.name ?? '').trim(),
    variety: String(merged.variety ?? '').trim(),
    season: merged.season || 'rabi',
    cultivationStatus: merged.cultivationStatus || 'planned',
    areaAcres: toSafeNumber(merged.areaAcres),
    location: String(merged.location ?? '').trim(),
    farmName: String(merged.farmName ?? '').trim(),
    imageUrl: merged.imageUrl || existing.imageUrl || '',
    createdAt: existing.createdAt || input.createdAt || now,
    updatedAt: now,
  };
}

const mockProvider = {
  list: () => simulate(() => store.all()),
  get: (id) => simulate(() => store.getById(id)),
  create: (payload) => simulate(() => store.insert(normalizeCrop(payload))),
  update: (id, patch) =>
    simulate(() => store.update(id, normalizeCrop(patch, store.getById(id) || {}))),
  remove: (id) => simulate(() => store.remove(id)),
};

const httpProvider = {
  list: () => apiClient.get('/crops'),
  get: (id) => apiClient.get(`/crops/${id}`),
  create: (payload) => apiClient.post('/crops', payload),
  update: (id, patch) => apiClient.put(`/crops/${id}`, patch),
  remove: (id) => apiClient.delete(`/crops/${id}`),
};

export const cropsService = useMockProvider ? mockProvider : httpProvider;

export { normalizeCrop };
export default cropsService;
