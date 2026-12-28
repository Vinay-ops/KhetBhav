// HTTP handlers for the current user's profile, preferences and reset.

const config = require('../config/environment');
const usersService = require('../services/usersService');
const demoSeed = require('../services/demoSeed');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { sendData, sendSuccess } = require('../utils/http');

const getProfile = asyncHandler(async (req, res) => sendData(res, await usersService.getProfile(req.user.id)));
const updateProfile = asyncHandler(async (req, res) => sendData(res, await usersService.updateProfile(req.user.id, req.body)));
const getPreferences = asyncHandler(async (req, res) => sendData(res, await usersService.getPreferences(req.user.id)));
const updatePreferences = asyncHandler(async (req, res) => sendData(res, await usersService.updatePreferences(req.user.id, req.body)));

/**
 * Development-only "reset sample data" action. It clears the user's own
 * application data and, when demo seeding is enabled, repopulates clearly
 * labelled demonstration records. Never available in production.
 */
const resetDemo = asyncHandler(async (req, res) => {
  if (config.isProduction) {
    throw ApiError.forbidden('Resetting demonstration data is not available in production.');
  }
  await usersService.resetUserData(req.user.id);
  if (config.enableDemoSeed) {
    await demoSeed.seedForUser(req.user.id);
  }
  return sendSuccess(res, 'Demonstration data reset.');
});

module.exports = { getProfile, updateProfile, getPreferences, updatePreferences, resetDemo };
