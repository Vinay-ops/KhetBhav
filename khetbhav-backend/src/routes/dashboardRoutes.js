const express = require('express');
const controller = require('../controllers/dashboardController');
const { validate } = require('../middleware/validate');
const { z, seasonEnum, isoDate } = require('../validators/common');

const router = express.Router();

const rangeQuerySchema = z.object({
  season: seasonEnum.optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

router.get('/overview', validate(rangeQuerySchema, 'query'), controller.overview);
router.get('/transactions', validate(rangeQuerySchema, 'query'), controller.transactions);
router.get('/crops', validate(rangeQuerySchema, 'query'), controller.crops);
router.get('/financial-performance', validate(rangeQuerySchema, 'query'), controller.financialPerformance);

module.exports = router;
