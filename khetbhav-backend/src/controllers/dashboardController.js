// HTTP handlers for dashboard aggregation endpoints.

const dashboardService = require('../services/dashboardService');
const asyncHandler = require('../utils/asyncHandler');
const { sendData } = require('../utils/http');

const overview = asyncHandler(async (req, res) => sendData(res, await dashboardService.overview(req.user.id, req.query)));
const transactions = asyncHandler(async (req, res) => sendData(res, await dashboardService.transactions(req.user.id, req.query)));
const crops = asyncHandler(async (req, res) => sendData(res, await dashboardService.crops(req.user.id, req.query)));
const financialPerformance = asyncHandler(async (req, res) => sendData(res, await dashboardService.financialPerformance(req.user.id, req.query)));

module.exports = { overview, transactions, crops, financialPerformance };
