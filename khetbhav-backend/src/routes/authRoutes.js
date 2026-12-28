const express = require('express');
const { issueToken } = require('../controllers/authController');

const router = express.Router();

// POST /auth/dev-token  { uid?, email?, name? }
router.post('/dev-token', issueToken);

module.exports = router;
