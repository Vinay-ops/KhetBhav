const express = require('express');
const config = require('../config/environment');
const { signUp, signIn, refresh, resetPassword, issueToken } = require('../controllers/authController');

const router = express.Router();

router.post('/register', signUp);
router.post('/login', signIn);
router.post('/refresh', refresh);
router.post('/reset-password', resetPassword);

if (!config.isProduction && config.auth.allowDevAuth) {
  router.post('/dev-token', issueToken);
}

module.exports = router;
