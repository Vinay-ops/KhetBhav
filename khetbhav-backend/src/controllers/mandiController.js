// HTTP handlers for mandi market & price endpoints.

const mandiService = require('../services/mandiService');
const asyncHandler = require('../utils/asyncHandler');
const { sendData, sendCreated, setPaginationHeaders } = require('../utils/http');
const { parsePagination, paginate, wantsPagination } = require('../utils/pagination');

const listRates = asyncHandler(async (req, res) => {
  const rows = await mandiService.list(req.user.id, req.query);
  if (wantsPagination(req.query)) {
    const { items, meta } = paginate(rows, parsePagination(req.query));
    setPaginationHeaders(res, meta);
    return sendData(res, items);
  }
  return sendData(res, rows);
});

const getRate = asyncHandler(async (req, res) => {
  const row = await mandiService.get(req.user.id, req.params.priceId);
  return sendData(res, row);
});

const createRate = asyncHandler(async (req, res) => {
  const row = await mandiService.create(req.user.id, req.body);
  return sendCreated(res, row);
});

const updateRate = asyncHandler(async (req, res) => {
  const row = await mandiService.update(req.user.id, req.params.priceId, req.body);
  return sendData(res, row);
});

const removeRate = asyncHandler(async (req, res) => {
  await mandiService.remove(req.user.id, req.params.priceId);
  return sendData(res, { deleted: true });
});

const history = asyncHandler(async (req, res) => {
  const rows = await mandiService.history(req.user.id, req.query);
  return sendData(res, rows);
});

const compare = asyncHandler(async (req, res) => {
  const result = await mandiService.compare(req.user.id, req.query);
  return sendData(res, result);
});

const listMarkets = asyncHandler(async (req, res) => {
  const rows = await mandiService.listMarkets(req.query);
  return sendData(res, rows);
});

const getMarket = asyncHandler(async (req, res) => {
  const row = await mandiService.getMarket(req.user.id, req.params.mandiId);
  return sendData(res, row);
});

module.exports = {
  listRates, getRate, createRate, updateRate, removeRate, history, compare, listMarkets, getMarket,
};
