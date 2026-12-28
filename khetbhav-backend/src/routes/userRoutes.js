const express = require('express');
const controller = require('../controllers/usersController');
const { validate } = require('../middleware/validate');
const { updateProfileSchema, updatePreferencesSchema } = require('../validators/userValidators');

const router = express.Router();

router.get('/me', controller.getProfile);
router
  .route('/me')
  .patch(validate(updateProfileSchema, 'body'), controller.updateProfile)
  .put(validate(updateProfileSchema, 'body'), controller.updateProfile);

router.get('/me/preferences', controller.getPreferences);
router
  .route('/me/preferences')
  .patch(validate(updatePreferencesSchema, 'body'), controller.updatePreferences)
  .put(validate(updatePreferencesSchema, 'body'), controller.updatePreferences);

router.post('/me/reset-demo', controller.resetDemo);

module.exports = router;
