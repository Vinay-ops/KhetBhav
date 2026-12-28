// Backward-compatible /me aliases for the existing React settings service
// (GET /me/profile, PUT /me/profile, POST /me/reset-demo).

const express = require('express');
const controller = require('../controllers/usersController');
const { validate } = require('../middleware/validate');
const { updateProfileSchema, updatePreferencesSchema } = require('../validators/userValidators');

const router = express.Router();

router
  .route('/profile')
  .get(controller.getProfile)
  .patch(validate(updateProfileSchema, 'body'), controller.updateProfile)
  .put(validate(updateProfileSchema, 'body'), controller.updateProfile);

router
  .route('/preferences')
  .get(controller.getPreferences)
  .patch(validate(updatePreferencesSchema, 'body'), controller.updatePreferences)
  .put(validate(updatePreferencesSchema, 'body'), controller.updatePreferences);

router.post('/reset-demo', controller.resetDemo);

module.exports = router;
