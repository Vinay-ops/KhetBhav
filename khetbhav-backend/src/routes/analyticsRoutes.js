const express = require('express');
const controller = require('../controllers/analyticsController');
const { validate } = require('../middleware/validate');
const { z, seasonEnum, isoDate } = require('../validators/common');

const router = express.Router();

const rangeQuerySchema = z.object({
  season: seasonEnum.optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

router.get('/overview', validate(rangeQuerySchema, 'query'), controller.overview);
router.get('/crops', validate(rangeQuerySchema, 'query'), controller.crops);
router.get('/expenses', validate(rangeQuerySchema, 'query'), controller.expenses);
router.get('/trends', validate(rangeQuerySchema, 'query'), controller.trends);
router.get('/season-comparison', validate(rangeQuerySchema, 'query'), controller.seasonComparison);
router.get('/reports', validate(rangeQuerySchema, 'query'), controller.reports);

module.exports = router;
