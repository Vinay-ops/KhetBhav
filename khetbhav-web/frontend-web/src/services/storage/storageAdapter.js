// Isolated browser-storage adapter.
// The rest of the app never touches `localStorage` directly — swapping this
// module (e.g. for IndexedDB or a memory store) is enough to change where the
// development provider persists data.

import { STORAGE_NAMESPACE } from '../../config/env';

const PREFIX = `${STORAGE_NAMESPACE}:`;
const memoryStore = new Map();

function hasLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const probe = '__khetbhav_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

const available = hasLocalStorage();

export const storageAdapter = {
  available,

  get(key, fallback = null) {
    try {
      const raw = available ? window.localStorage.getItem(PREFIX + key) : memoryStore.get(PREFIX + key);
      if (raw === null || raw === undefined) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  },

  set(key, value) {
    try {
      const raw = JSON.stringify(value);
      if (available) window.localStorage.setItem(PREFIX + key, raw);
      else memoryStore.set(PREFIX + key, raw);
    } catch {
      // Storage full / disabled — degrade silently to the in-memory store.
      try {
        memoryStore.set(PREFIX + key, JSON.stringify(value));
      } catch {
        /* ignore */
      }
    }
  },

  remove(key) {
    try {
      if (available) window.localStorage.removeItem(PREFIX + key);
      else memoryStore.delete(PREFIX + key);
    } catch {
      /* ignore */
    }
  },

  clear() {
    try {
      if (available) {
        Object.keys(window.localStorage)
          .filter((k) => k.startsWith(PREFIX))
          .forEach((k) => window.localStorage.removeItem(k));
      } else {
        memoryStore.clear();
      }
    } catch {
      /* ignore */
    }
  },
};

export default storageAdapter;
