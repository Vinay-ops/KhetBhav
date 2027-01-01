// PostgreSQL repository driver (Supabase-hosted Postgres).
//
// Derives every statement from the shared descriptors so column names, JSON
// handling and primary keys stay consistent with the in-memory driver.

const { descriptors, toSnake, toCamel } = require('../descriptors');

function quote(identifier) {
  return `"${identifier}"`;
}

function mapRow(row, dbToColumn) {
  if (!row) return null;
  const mapped = {};
  for (const [key, value] of Object.entries(row)) {
    mapped[dbToColumn[key] || toCamel(key)] = value;
  }
  return mapped;
}

function makeRepository(db, descriptor) {
  const {
    table, primaryKey, columns, jsonColumns = [],
  } = descriptor;

  const columnToDb = {};
  const dbToColumn = {};
  for (const column of columns) {
    const dbColumn = toSnake(column);
    columnToDb[column] = dbColumn;
    dbToColumn[dbColumn] = column;
  }
  const pkDb = columnToDb[primaryKey];

  const encode = (column, value) => (jsonColumns.includes(column) ? JSON.stringify(value) : value);

  const buildWhere = (filters) => {
    const clauses = [];
    const params = [];
    for (const [column, value] of Object.entries(filters || {})) {
      const dbColumn = columnToDb[column];
      if (!dbColumn || value === undefined) continue;
      params.push(encode(column, value));
      clauses.push(`${quote(dbColumn)} = $${params.length}`);
    }
    return { clauses, params };
  };

  return {
    descriptor,

    async findById(id, filters = {}) {
      const { clauses, params } = buildWhere(filters);
      params.push(id);
      const where = [`${quote(pkDb)} = $${params.length}`, ...clauses];
      const { rows } = await db.query(
        `SELECT * FROM ${quote(table)} WHERE ${where.join(' AND ')} LIMIT 1`,
        params,
      );
      return mapRow(rows[0], dbToColumn);
    },

    async findOne(filters = {}) {
      const { clauses, params } = buildWhere(filters);
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const { rows } = await db.query(
        `SELECT * FROM ${quote(table)} ${where} LIMIT 1`,
        params,
      );
      return mapRow(rows[0], dbToColumn);
    },

    async list(filters = {}, { orderBy = 'createdAt', direction = 'desc' } = {}) {
      const { clauses, params } = buildWhere(filters);
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const orderDb = columnToDb[orderBy] || 'created_at';
      const dir = direction === 'asc' ? 'ASC' : 'DESC';
      const { rows } = await db.query(
        `SELECT * FROM ${quote(table)} ${where} ORDER BY ${quote(orderDb)} ${dir}`,
        params,
      );
      return rows.map((row) => mapRow(row, dbToColumn));
    },

    async count(filters = {}) {
      const { clauses, params } = buildWhere(filters);
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const { rows } = await db.query(
        `SELECT COUNT(*)::int AS total FROM ${quote(table)} ${where}`,
        params,
      );
      return rows[0]?.total ?? 0;
    },

    async insert(data) {
      const record = {};
      for (const column of columns) {
        if (data[column] !== undefined) record[column] = data[column];
      }
      if (columns.includes('createdAt') && !record.createdAt) record.createdAt = new Date().toISOString();
      if (columns.includes('updatedAt')) record.updatedAt = new Date().toISOString();

      const keys = Object.keys(record);
      if (keys.length === 0) {
        const { rows } = await db.query(`INSERT INTO ${quote(table)} DEFAULT VALUES RETURNING *`);
        return mapRow(rows[0], dbToColumn);
      }
      const cols = keys.map((key) => quote(columnToDb[key]));
      const placeholders = keys.map((_, index) => `$${index + 1}`);
      const values = keys.map((key) => encode(key, record[key]));
      const { rows } = await db.query(
        `INSERT INTO ${quote(table)} (${cols.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`,
        values,
      );
      return mapRow(rows[0], dbToColumn);
    },

    async insertMany(items) {
      const created = [];
      for (const item of items) {
        // Sequential to preserve statement determinism; callers use small batches.
        // eslint-disable-next-line no-await-in-loop
        created.push(await this.insert(item));
      }
      return created;
    },

    async update(id, patch, filters = {}) {
      const record = {};
      for (const column of columns) {
        if (column !== primaryKey && patch[column] !== undefined) record[column] = patch[column];
      }
      if (columns.includes('updatedAt')) record.updatedAt = new Date().toISOString();

      const keys = Object.keys(record);
      const params = [];
      const sets = keys.map((key) => {
        params.push(encode(key, record[key]));
        return `${quote(columnToDb[key])} = $${params.length}`;
      });

      params.push(id);
      const where = [`${quote(pkDb)} = $${params.length}`];
      for (const [column, value] of Object.entries(filters || {})) {
        const dbColumn = columnToDb[column];
        if (!dbColumn || value === undefined) continue;
        params.push(encode(column, value));
        where.push(`${quote(dbColumn)} = $${params.length}`);
      }

      const sql = keys.length
        ? `UPDATE ${quote(table)} SET ${sets.join(', ')} WHERE ${where.join(' AND ')} RETURNING *`
        : `SELECT * FROM ${quote(table)} WHERE ${where.join(' AND ')} LIMIT 1`;

      const { rows } = await db.query(sql, params);
      return mapRow(rows[0], dbToColumn);
    },

    async remove(id, filters = {}) {
      const { clauses, params } = buildWhere(filters);
      params.push(id);
      const where = [`${quote(pkDb)} = $${params.length}`, ...clauses];
      const { rowCount } = await db.query(
        `DELETE FROM ${quote(table)} WHERE ${where.join(' AND ')}`,
        params,
      );
      return rowCount > 0;
    },

    async removeWhere(filters = {}) {
      const { clauses, params } = buildWhere(filters);
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const { rowCount } = await db.query(`DELETE FROM ${quote(table)} ${where}`, params);
      return rowCount;
    },
  };
}

function buildScopedRepositories(executor) {
  const repositories = {};
  for (const [key, descriptor] of Object.entries(descriptors)) {
    repositories[key] = makeRepository(executor, descriptor);
  }
  return repositories;
}

function buildPostgresRepositories() {
  // Required lazily so the memory driver never loads `pg`.
  // eslint-disable-next-line global-require
  const db = require('../../config/database');
  const repositories = buildScopedRepositories(db);
  repositories.withTransaction = (handler) =>
    db.withTransaction((client) => handler(buildScopedRepositories(client)));
  return repositories;
}

module.exports = { buildPostgresRepositories };
