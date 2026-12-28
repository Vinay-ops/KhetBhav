// HTTP handlers for profit-analysis endpoints.

const analyticsService = require('../services/analyticsService');
const asyncHandler = require('../utils/asyncHandler');
const { sendData } = require('../utils/http');

const overview = asyncHandler(async (req, res) => sendData(res, await analyticsService.overview(req.user.id, req.query)));
const crops = asyncHandler(async (req, res) => sendData(res, await analyticsService.crops(req.user.id, req.query)));
const expenses = asyncHandler(async (req, res) => sendData(res, await analyticsService.expenses(req.user.id, req.query)));
const trends = asyncHandler(async (req, res) => sendData(res, await analyticsService.trends(req.user.id, req.query)));
const seasonComparison = asyncHandler(async (req, res) => sendData(res, await analyticsService.seasonComparison(req.user.id, req.query)));
const reports = asyncHandler(async (req, res) => sendData(res, await analyticsService.reports(req.user.id, req.query)));

module.exports = { overview, crops, expenses, trends, seasonComparison, reports };
