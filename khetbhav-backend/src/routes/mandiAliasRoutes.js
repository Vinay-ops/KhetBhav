// Backward-compatible aliases for the existing React client, which calls
// /mandi/rates and /mandi/history. These map onto the canonical mandi price
// handlers so the same controllers and validation apply.

const express = require('express');
const controller = require('../controllers/mandiController');
const { validate } = require('../middleware/validate');
const {
  createRateSchema, updateRateSchema, listRateQuerySchema, historyQuerySchema, rateIdParamSchema,
} = require('../validators/mandiValidators');

const router = express.Router();

router.get('/rates', validate(listRateQuerySchema, 'query'), controller.listRates);
router.get('/history', validate(historyQuerySchema, 'query'), controller.history);

router.post('/rates', validate(createRateSchema, 'body'), controller.createRate);

router
  .route('/rates/:priceId')
  .patch(validate(rateIdParamSchema, 'params'), validate(updateRateSchema, 'body'), controller.updateRate)
  .put(validate(rateIdParamSchema, 'params'), validate(updateRateSchema, 'body'), controller.updateRate)
  .delete(validate(rateIdParamSchema, 'params'), controller.removeRate);

module.exports = router;
