// Mandi sync routes.
//
// These routes sit under /api/mandi and are protected by both the existing
// `authenticate` middleware (Firebase token) and the admin-secret gate inside
// the controller. The combination prevents:
//   - Unauthenticated callers from reaching the admin gate.
//   - Authenticated non-admin users from triggering expensive sync operations.

const express = require('express');
const controller = require('../controllers/mandiSyncController');

const router = express.Router();

// POST /api/mandi/sync          — trigger a price synchronisation
router.post('/sync', controller.triggerSync);

// GET  /api/mandi/sync/status   — return the most-recent sync log entry
router.get('/sync/status', controller.syncStatus);

module.exports = router;
