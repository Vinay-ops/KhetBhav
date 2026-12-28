const express = require('express');
const controller = require('../controllers/alertsController');
const { validate } = require('../middleware/validate');
const {
  createAlertSchema, updateAlertSchema, listAlertQuerySchema, alertIdParamSchema,
} = require('../validators/alertValidators');

const router = express.Router();

router.get('/', validate(listAlertQuerySchema, 'query'), controller.list);
router.get('/history', controller.history);
router.get('/:alertId', validate(alertIdParamSchema, 'params'), controller.get);

router.post('/', validate(createAlertSchema, 'body'), controller.create);

router
  .route('/:alertId')
  .patch(validate(alertIdParamSchema, 'params'), validate(updateAlertSchema, 'body'), controller.update)
  .put(validate(alertIdParamSchema, 'params'), validate(updateAlertSchema, 'body'), controller.update)
  .delete(validate(alertIdParamSchema, 'params'), controller.remove);

module.exports = router;
