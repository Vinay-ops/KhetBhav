const express = require('express');
const controller = require('../controllers/mandiController');
const { validate } = require('../middleware/validate');
const {
  createRateSchema, updateRateSchema, listRateQuerySchema, compareQuerySchema, historyQuerySchema, rateIdParamSchema,
} = require('../validators/mandiValidators');

const router = express.Router();

router.get('/', validate(listRateQuerySchema, 'query'), controller.listRates);
router.get('/compare', validate(compareQuerySchema, 'query'), controller.compare);
router.get('/history', validate(historyQuerySchema, 'query'), controller.history);
router.get('/markets', controller.listMarkets);
router.get('/:priceId', validate(rateIdParamSchema, 'params'), controller.getRate);

router.post('/', validate(createRateSchema, 'body'), controller.createRate);

router
  .route('/:priceId')
  .patch(validate(rateIdParamSchema, 'params'), validate(updateRateSchema, 'body'), controller.updateRate)
  .put(validate(rateIdParamSchema, 'params'), validate(updateRateSchema, 'body'), controller.updateRate)
  .delete(validate(rateIdParamSchema, 'params'), controller.removeRate);

module.exports = router;
