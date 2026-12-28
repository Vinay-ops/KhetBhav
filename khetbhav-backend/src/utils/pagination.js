// Query-string pagination parsing and in-memory slicing.
//
// Filtering/sorting are performed in the service layer over user-scoped rows,
// so pagination lives here as a small reusable helper.

const { toSafeNumber } = require('./numbers');

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;

function parsePagination(query = {}) {
  const page = Math.max(1, Math.trunc(toSafeNumber(query.page, 1)));
  const requestedSize = Math.trunc(toSafeNumber(query.pageSize, DEFAULT_PAGE_SIZE));
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, requestedSize));
  return { page, pageSize };
}

/** Slice a list and report the total BEFORE slicing. */
function paginate(items, { page, pageSize }) {
  const total = items.length;
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    meta: { total, page, pageSize },
  };
}

/** True when the caller explicitly asked for pagination. */
function wantsPagination(query = {}) {
  return query.page !== undefined || query.pageSize !== undefined;
}

module.exports = { parsePagination, paginate, wantsPagination, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE };
