// Price alert request schemas.

const { z, idParam, optionalString, conditionEnum, booleanish } = require('./common');

const createAlertSchema = z.object({
  cropName: z.string().trim().min(1, { message: 'A commodity is required.' }).max(80),
  mandi: optionalString(180),
  condition: conditionEnum.optional(),
  targetPrice: z.coerce.number().positive({ message: 'Target price must be greater than zero.' }),
  currentPrice: z.coerce.number().min(0).optional(),
  enabled: z.boolean().optional(),
});

const updateAlertSchema = z.object({
  cropName: z.string().trim().min(1).max(80).optional(),
  mandi: optionalString(180),
  condition: conditionEnum.optional(),
  targetPrice: z.coerce.number().positive().optional(),
  currentPrice: z.coerce.number().min(0).optional(),
  enabled: z.boolean().optional(),
});

const listAlertQuerySchema = z.object({
  enabled: booleanish.optional(),
  cropName: z.string().trim().max(80).optional(),
});

const alertIdParamSchema = z.object({ alertId: idParam });

module.exports = {
  createAlertSchema,
  updateAlertSchema,
  listAlertQuerySchema,
  alertIdParamSchema,
};
