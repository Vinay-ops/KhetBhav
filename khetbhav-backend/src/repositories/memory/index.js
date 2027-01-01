// In-memory repository driver.
//
// Used for local development and the automated test suite when no PostgreSQL
// connection is available. It shares the descriptor definitions with the
// PostgreSQL driver so both behave identically at the repository boundary.
//
// This driver is NEVER allowed in production (enforced in environment.js).

const { descriptors } = require('../descriptors');

const store = new Map();

function tableRows(table) {
  if (!store.has(table)) store.set(table, []);
  return store.get(table);
}

function clone(row) {
  return row === null || row === undefined ? row : structuredClone(row);
}

function matches(row, filters) {
  return Object.entries(filters || {}).every(([key, value]) => row[key] === value);
}

/** Restore every table to an empty state (tests call this between suites). */
function resetMemoryStore() {
  store.clear();
}

function makeRepository(descriptor) {
  const { table, primaryKey, columns } = descriptor;
  const now = () => new Date().toISOString();

  const pickColumns = (data) => {
    const record = {};
    for (const column of columns) {
      if (data[column] !== undefined) record[column] = data[column];
    }
    return record;
  };

  return {
    descriptor,

    findById(id, filters = {}) {
      const row = tableRows(table).find((item) => item[primaryKey] === id && matches(item, filters));
      return clone(row) || null;
    },

    findOne(filters = {}) {
      const row = tableRows(table).find((item) => matches(item, filters));
      return clone(row) || null;
    },

    list(filters = {}, { orderBy = 'createdAt', direction = 'desc' } = {}) {
      const rows = tableRows(table).filter((item) => matches(item, filters));
      const sorted = [...rows].sort((a, b) => {
        const left = a[orderBy];
        const right = b[orderBy];
        if (left === right) return 0;
        if (left === undefined || left === null) return 1;
        if (right === undefined || right === null) return -1;
        const result = left > right ? 1 : -1;
        return direction === 'asc' ? result : -result;
      });
      return sorted.map(clone);
    },

    count(filters = {}) {
      return tableRows(table).filter((item) => matches(item, filters)).length;
    },

    insert(data) {
      const record = pickColumns(data);
      if (columns.includes('createdAt') && !record.createdAt) record.createdAt = now();
      if (columns.includes('updatedAt')) record.updatedAt = now();
      tableRows(table).push(record);
      return clone(record);
    },

    insertMany(items) {
      return items.map((item) => this.insert(item));
    },

    update(id, patch, filters = {}) {
      const rows = tableRows(table);
      const index = rows.findIndex((item) => item[primaryKey] === id && matches(item, filters));
      if (index === -1) return null;
      const next = { ...rows[index], ...pickColumns(patch) };
      if (columns.includes('updatedAt')) next.updatedAt = now();
      rows[index] = next;
      return clone(next);
    },

    remove(id, filters = {}) {
      const rows = tableRows(table);
      const index = rows.findIndex((item) => item[primaryKey] === id && matches(item, filters));
      if (index === -1) return false;
      rows.splice(index, 1);
      return true;
    },

    removeWhere(filters = {}) {
      const rows = tableRows(table);
      const kept = rows.filter((item) => !matches(item, filters));
      const removed = rows.length - kept.length;
      store.set(table, kept);
      return removed;
    },
  };
}

function buildMemoryRepositories() {
  const repositories = {};
  for (const [key, descriptor] of Object.entries(descriptors)) {
    repositories[key] = makeRepository(descriptor);
  }
  repositories.reset = resetMemoryStore;
  repositories.withTransaction = async (handler) => handler(repositories);
  return repositories;
}

module.exports = { buildMemoryRepositories, resetMemoryStore };
