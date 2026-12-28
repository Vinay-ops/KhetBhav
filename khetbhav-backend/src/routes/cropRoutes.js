const express = require('express');
const controller = require('../controllers/cropsController');
const { validate } = require('../middleware/validate');
const {
  createCropSchema, updateCropSchema, listCropQuerySchema, cropIdParamSchema, deleteCropQuerySchema,
} = require('../validators/cropValidators');

const router = express.Router();

router.get('/', validate(listCropQuerySchema, 'query'), controller.list);
router.get('/summary', controller.summary);
router.get('/:cropId', validate(cropIdParamSchema, 'params'), controller.get);

router.post('/', validate(createCropSchema, 'body'), controller.create);

router
  .route('/:cropId')
  .patch(validate(cropIdParamSchema, 'params'), validate(updateCropSchema, 'body'), controller.update)
  .put(validate(cropIdParamSchema, 'params'), validate(updateCropSchema, 'body'), controller.update)
  .delete(validate(cropIdParamSchema, 'params'), validate(deleteCropQuerySchema, 'query'), controller.remove);

module.exports = router;
