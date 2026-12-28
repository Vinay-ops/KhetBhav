const express = require('express');
const controller = require('../controllers/mandiController');
const { validate } = require('../middleware/validate');
const { z, idParam } = require('../validators/common');

const router = express.Router();

const mandiIdParamSchema = z.object({ mandiId: idParam });
const listMarketQuerySchema = z.object({
  district: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
  search: z.string().trim().max(120).optional(),
});

router.get('/', validate(listMarketQuerySchema, 'query'), controller.listMarkets);
router.get('/:mandiId', validate(mandiIdParamSchema, 'params'), controller.getMarket);

module.exports = router;
