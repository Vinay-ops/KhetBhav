// Mandi market & price request schemas.

const { z, idParam, isoDate, optionalString, optionalMoney, sortDirection, pagination, optionalId } = require('./common');

const mandiBody = {
  mandi: z.string().trim().min(1, { message: 'Mandi name is required.' }).max(180),
  commodity: z.string().trim().min(1, { message: 'Commodity is required.' }).max(80),
  variety: optionalString(80),
  district: optionalString(120),
  state: optionalString(120),
  modalPrice: z.coerce.number().positive({ message: 'Modal price must be greater than zero.' }),
  minPrice: optionalMoney,
  maxPrice: optionalMoney,
  transportCostPerQtl: optionalMoney,
  distanceKm: optionalMoney,
  updatedDate: isoDate.optional(),
};

const createRateSchema = z.object(mandiBody);

const updateRateSchema = z.object({
  ...mandiBody,
  mandi: z.string().trim().min(1).max(180).optional(),
  commodity: z.string().trim().min(1).max(80).optional(),
  modalPrice: z.coerce.number().positive().optional(),
});

const listRateQuerySchema = z.object({
  commodity: z.string().trim().max(80).optional(),
  variety: z.string().trim().max(80).optional(),
  district: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
  mandiId: optionalId,
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  search: z.string().trim().max(120).optional(),
  sortBy: z.enum(['updatedDate', 'modalPrice', 'distanceKm', 'commodity']).optional(),
  direction: sortDirection,
  ...pagination,
});

const compareQuerySchema = z.object({
  commodity: z.string().trim().max(80).optional(),
  variety: z.string().trim().max(80).optional(),
  district: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
});

const historyQuerySchema = z.object({ commodity: z.string().trim().max(80).optional() });

const rateIdParamSchema = z.object({ priceId: idParam });

module.exports = {
  createRateSchema,
  updateRateSchema,
  listRateQuerySchema,
  compareQuerySchema,
  historyQuerySchema,
  rateIdParamSchema,
};
