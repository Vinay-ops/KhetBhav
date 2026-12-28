// API router assembly.
//
// Public routes: /health and (local only) /auth/dev-token.
// Every business route is behind the `authenticate` middleware, which resolves
// the verified token identity into `req.user`. No route trusts a client-supplied
// user id.

const express = require('express');
const config = require('../config/environment');
const { authenticate } = require('../middleware/authenticate');

const healthRoutes = require('./healthRoutes');
const authRoutes = require('./authRoutes');
const cropRoutes = require('./cropRoutes');
const transactionRoutes = require('./transactionRoutes');
const mandiPriceRoutes = require('./mandiPriceRoutes');
const mandiMarketRoutes = require('./mandiMarketRoutes');
const mandiAliasRoutes = require('./mandiAliasRoutes');
const alertRoutes = require('./alertRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const analyticsRoutes = require('./analyticsRoutes');
const userRoutes = require('./userRoutes');
const meAliasRoutes = require('./meAliasRoutes');

function buildApiRouter() {
  const router = express.Router();

  // --- Public ---------------------------------------------------------------
  router.use('/health', healthRoutes);

  // The development token endpoint is only reachable outside production and
  // only when dev auth is explicitly enabled.
  if (!config.isProduction && config.auth.allowDevAuth) {
    router.use('/auth', authRoutes);
  }

  // --- Authenticated --------------------------------------------------------
  router.use('/crops', authenticate, cropRoutes);
  router.use('/transactions', authenticate, transactionRoutes);
  router.use('/mandi-prices', authenticate, mandiPriceRoutes);
  router.use('/mandis', authenticate, mandiMarketRoutes);
  router.use('/mandi', authenticate, mandiAliasRoutes);
  router.use('/alerts', authenticate, alertRoutes);
  router.use('/dashboard', authenticate, dashboardRoutes);
  router.use('/analytics', authenticate, analyticsRoutes);
  router.use('/users', authenticate, userRoutes);
  router.use('/me', authenticate, meAliasRoutes);

  return router;
}

module.exports = { buildApiRouter };
