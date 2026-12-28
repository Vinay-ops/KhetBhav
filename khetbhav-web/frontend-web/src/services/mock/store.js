// Development data provider primitives.
//
// Collections are persisted through the isolated storage adapter and exposed
// with a tiny CRUD surface. Nothing here is imported by components — only by
// the service layer, which makes swapping to HTTP calls a one-file change.

import { storageAdapter } from '../storage/storageAdapter';
import { MOCK_LATENCY_MS } from '../../config/env';

export function createId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Wrap a synchronous computation in a promise with simulated latency. */
export function simulate(compute, latency = MOCK_LATENCY_MS) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(compute());
      } catch (error) {
        reject(error);
      }
    }, latency);
  });
}

const registry = new Map();

/**
 * Create (or reuse) a persisted collection.
 * @param {string} name      collection name (storage key suffix)
 * @param {Array}  seedItems default records used when nothing is stored yet
 */
export function createCollectionStore(name, seedItems = []) {
  if (registry.has(name)) return registry.get(name);

  const storageKey = `data:${name}`;
  let items = storageAdapter.get(storageKey, null);

  if (!Array.isArray(items) || items.length === 0) {
    items = seedItems.map((item) => ({ ...item }));
    storageAdapter.set(storageKey, items);
  }

  const persist = () => storageAdapter.set(storageKey, items);
  const clone = (item) => (item ? { ...item } : item);

  const store = {
    name,
    all: () => items.map(clone),
    getById: (id) => clone(items.find((item) => item.id === id)),
    find: (predicate) => clone(items.find(predicate)),
    filter: (predicate) => items.filter(predicate).map(clone),
    insert(item) {
      items = [item, ...items];
      persist();
      return clone(item);
    },
    update(id, patch) {
      const index = items.findIndex((item) => item.id === id);
      if (index === -1) return null;
      items[index] = { ...items[index], ...patch, id };
      persist();
      return clone(items[index]);
    },
    remove(id) {
      const before = items.length;
      items = items.filter((item) => item.id !== id);
      persist();
      return items.length < before;
    },
    /** Replace every record (used for bulk imports / seeding). */
    replaceAll(next) {
      items = next.map(clone);
      persist();
      return store.all();
    },
    reset() {
      items = seedItems.map((item) => ({ ...item }));
      persist();
      return store.all();
    },
  };

  registry.set(name, store);
  return store;
}

/** Reset every registered collection back to its seed data. */
export function resetAllStores() {
  registry.forEach((store) => store.reset());
}

export function getStoreNames() {
  return Array.from(registry.keys());
}
