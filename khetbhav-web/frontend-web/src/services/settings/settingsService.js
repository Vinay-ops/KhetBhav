// Settings / profile service. Keeps the farmer profile and application
// preferences behind the same provider abstraction as the other domains.

import { useMockProvider } from '../../config/env';
import { apiClient } from '../api/apiClient';
import { createCollectionStore, simulate, resetAllStores } from '../mock/store';
import { PROFILE_SEED } from '../mock/mockData';
import { toSafeNumber } from '../../utils/number';

const store = createCollectionStore('profile', useMockProvider ? [PROFILE_SEED] : []);

function readProfile() {
  return store.getById(PROFILE_SEED.id) || store.all()[0] || { ...PROFILE_SEED };
}

function normalizeProfile(input = {}, existing = {}) {
  const merged = { ...existing, ...input };
  return {
    ...merged,
    id: existing.id || PROFILE_SEED.id,
    name: String(merged.name ?? '').trim(),
    totalLandAcres: toSafeNumber(merged.totalLandAcres),
    notifications: { ...(existing.notifications || {}), ...(merged.notifications || {}) },
  };
}

const mockProvider = {
  getProfile: () => simulate(() => readProfile()),
  updateProfile: (patch) =>
    simulate(() => store.update(PROFILE_SEED.id, normalizeProfile(patch, readProfile()))),
  resetDemoData: () =>
    simulate(() => {
      resetAllStores();
      return true;
    }),
};

const httpProvider = {
  getProfile: () => apiClient.get('/me/profile'),
  updateProfile: (patch) => apiClient.put('/me/profile', patch),
  resetDemoData: () => apiClient.post('/me/reset-demo'),
};

export const settingsService = useMockProvider ? mockProvider : httpProvider;
export default settingsService;
