const express = require('express');
const controller = require('../controllers/transactionsController');
const { validate } = require('../middleware/validate');
const {
  createTransactionSchema, updateTransactionSchema, listTransactionQuerySchema, transactionIdParamSchema,
} = require('../validators/transactionValidators');

const router = express.Router();

router.get('/', validate(listTransactionQuerySchema, 'query'), controller.list);
router.get('/summary', validate(listTransactionQuerySchema, 'query'), controller.summary);
router.get('/:transactionId', validate(transactionIdParamSchema, 'params'), controller.get);

router.post('/', validate(createTransactionSchema, 'body'), controller.create);

router
  .route('/:transactionId')
  .patch(validate(transactionIdParamSchema, 'params'), validate(updateTransactionSchema, 'body'), controller.update)
  .put(validate(transactionIdParamSchema, 'params'), validate(updateTransactionSchema, 'body'), controller.update)
  .delete(validate(transactionIdParamSchema, 'params'), controller.remove);

module.exports = router;
