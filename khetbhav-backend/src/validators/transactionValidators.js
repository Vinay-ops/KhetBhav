// Crop Diary (expenses + sales) request schemas.
//
// A transaction is a discriminated union on `type`: expenses carry an `amount`
// while sales carry `quantity` + `pricePerUnit` (+ optional unit/mandi/buyer).
// This prevents an expense and a sale from being mixed in one payload.

const { z, idParam, isoDate, optionalString, categoryEnum, unitEnum, transactionTypeEnum, sortDirection, pagination, optionalId } = require('./common');

const cropId = idParam;

const expenseBody = {
  type: z.literal('expense'),
  cropId,
  categoryId: categoryEnum.optional(),
  description: z.string().trim().min(1, { message: 'A description is required.' }).max(300),
  amount: z.coerce.number().positive({ message: 'Amount must be greater than zero.' }),
  date: isoDate,
};

const saleBody = {
  type: z.literal('income'),
  cropId,
  quantity: z.coerce.number().positive({ message: 'Quantity must be greater than zero.' }),
  unit: unitEnum.optional(),
  pricePerUnit: z.coerce.number().positive({ message: 'Price per unit must be greater than zero.' }),
  date: isoDate,
  mandi: optionalString(180),
  buyer: optionalString(180),
  description: optionalString(300),
};

const createTransactionSchema = z.discriminatedUnion('type', [
  z.object(expenseBody),
  z.object(saleBody),
]);

const updateTransactionSchema = z.object({
  type: transactionTypeEnum.optional(),
  cropId: idParam.optional(),
  categoryId: categoryEnum.optional(),
  description: optionalString(300),
  amount: z.coerce.number().positive().optional(),
  quantity: z.coerce.number().positive().optional(),
  unit: unitEnum.optional(),
  pricePerUnit: z.coerce.number().min(0).optional(),
  date: isoDate.optional(),
  mandi: optionalString(180),
  buyer: optionalString(180),
});

const listTransactionQuerySchema = z.object({
  type: transactionTypeEnum.optional(),
  cropId: optionalId,
  categoryId: z.enum(['seeds', 'fertilizers', 'pesticides', 'labour', 'irrigation', 'machinery', 'transportation', 'other', 'crop-sale']).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  search: z.string().trim().max(120).optional(),
  sortBy: z.enum(['date', 'amount', 'createdAt']).optional(),
  direction: sortDirection,
  ...pagination,
});

const transactionIdParamSchema = z.object({ transactionId: idParam });

module.exports = {
  createTransactionSchema,
  updateTransactionSchema,
  listTransactionQuerySchema,
  transactionIdParamSchema,
};
