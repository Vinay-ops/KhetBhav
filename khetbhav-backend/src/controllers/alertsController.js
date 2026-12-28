// HTTP handlers for price alert endpoints.

const alertsService = require('../services/alertsService');
const asyncHandler = require('../utils/asyncHandler');
const { sendData, sendCreated } = require('../utils/http');

const list = asyncHandler(async (req, res) => {
  const rows = await alertsService.list(req.user.id, req.query);
  return sendData(res, rows);
});

const history = asyncHandler(async (req, res) => {
  const rows = await alertsService.history(req.user.id);
  return sendData(res, rows);
});

const get = asyncHandler(async (req, res) => {
  const row = await alertsService.get(req.user.id, req.params.alertId);
  return sendData(res, row);
});

const create = asyncHandler(async (req, res) => {
  const row = await alertsService.create(req.user.id, req.body);
  return sendCreated(res, row);
});

const update = asyncHandler(async (req, res) => {
  const row = await alertsService.update(req.user.id, req.params.alertId, req.body);
  return sendData(res, row);
});

const remove = asyncHandler(async (req, res) => {
  await alertsService.remove(req.user.id, req.params.alertId);
  return sendData(res, { deleted: true });
});

module.exports = { list, history, get, create, update, remove };
