// HTTP handlers for crop endpoints. Controllers stay thin: they resolve the
// authenticated user, delegate to the service and shape the response.

const cropsService = require('../services/cropsService');
const asyncHandler = require('../utils/asyncHandler');
const { sendData, sendCreated, setPaginationHeaders } = require('../utils/http');
const { parsePagination, paginate, wantsPagination } = require('../utils/pagination');

const list = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const rows = await cropsService.list(userId, req.query);
  if (wantsPagination(req.query)) {
    const { items, meta } = paginate(rows, parsePagination(req.query));
    setPaginationHeaders(res, meta);
    return sendData(res, items);
  }
  return sendData(res, rows);
});

const get = asyncHandler(async (req, res) => {
  const row = await cropsService.get(req.user.id, req.params.cropId);
  return sendData(res, row);
});

const create = asyncHandler(async (req, res) => {
  const row = await cropsService.create(req.user.id, req.body);
  return sendCreated(res, row);
});

const update = asyncHandler(async (req, res) => {
  const row = await cropsService.update(req.user.id, req.params.cropId, req.body);
  return sendData(res, row);
});

const remove = asyncHandler(async (req, res) => {
  const force = req.query.force === 'true' || req.query.force === '1';
  const result = await cropsService.remove(req.user.id, req.params.cropId, { force });
  return sendData(res, result);
});

const summary = asyncHandler(async (req, res) => {
  const result = await cropsService.summary(req.user.id);
  return sendData(res, result);
});

module.exports = { list, get, create, update, remove, summary };
