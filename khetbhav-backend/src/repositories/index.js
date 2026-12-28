// Repository factory.
//
// Services depend on this object only; they never know whether the data lives
// in PostgreSQL or in the in-memory development store.

const config = require('../config/environment');
const { buildMemoryRepositories, resetMemoryStore } = require('./memory');
const { buildPostgresRepositories } = require('./postgres');

let instance = null;

function getRepositories() {
  if (instance) return instance;
  instance = config.database.driver === 'postgres'
    ? buildPostgresRepositories()
    : buildMemoryRepositories();
  return instance;
}

/** Reset cached repositories and (for the memory driver) clear all rows. */
function resetRepositories() {
  resetMemoryStore();
  instance = null;
}

module.exports = { getRepositories, resetRepositories };
