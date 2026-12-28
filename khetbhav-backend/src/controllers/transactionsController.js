// HTTP handlers for crop diary (expense + sale) endpoints.

const transactionsService = require('../services/transactionsService');
const asyncHandler = require('../utils/asyncHandler');
const { sendData, sendCreated, setPaginationHeaders } = require('../utils/http');
const { parsePagination, paginate, wantsPagination } = require('../utils/pagination');

const list = asyncHandler(async (req, res) => {
  const rows = await transactionsService.list(req.user.id, req.query);
  if (wantsPagination(req.query)) {
    const { items, meta } = paginate(rows, parsePagination(req.query));
    setPaginationHeaders(res, meta);
    return sendData(res, items);
  }
  return sendData(res, rows);
});

const get = asyncHandler(async (req, res) => {
  const row = await transactionsService.get(req.user.id, req.params.transactionId);
  return sendData(res, row);
});

const create = asyncHandler(async (req, res) => {
  const row = await transactionsService.create(req.user.id, req.body);
  return sendCreated(res, row);
});

const update = asyncHandler(async (req, res) => {
  const row = await transactionsService.update(req.user.id, req.params.transactionId, req.body);
  return sendData(res, row);
});

const remove = asyncHandler(async (req, res) => {
  await transactionsService.remove(req.user.id, req.params.transactionId);
  return sendData(res, { deleted: true });
});

const summary = asyncHandler(async (req, res) => {
  const result = await transactionsService.summary(req.user.id, req.query);
  return sendData(res, result);
});

module.exports = { list, get, create, update, remove, summary };
