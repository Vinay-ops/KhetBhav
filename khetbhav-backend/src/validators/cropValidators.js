// Crop request schemas.
//
// Unknown keys are stripped (Zod's default) so harmless extra fields never
// cause a 400, while required fields and value ranges are still enforced.

const { z, idParam, isoDate, optionalDate, optionalString, seasonEnum, statusEnum, sortDirection, pagination, optionalId } = require('./common');

const cropBody = {
  name: z.string().trim().min(1, { message: 'Crop name is required.' }).max(120),
  variety: optionalString(120),
  season: seasonEnum.optional(),
  cultivationStatus: statusEnum.optional(),
  areaAcres: z.coerce.number().min(0).max(100000).optional(),
  sowingDate: optionalDate,
  expectedHarvestDate: optionalDate,
  location: optionalString(180),
  farmName: optionalString(180),
  farmId: optionalId,
  imageUrl: optionalString(2048),
};

const createCropSchema = z.object(cropBody);

const updateCropSchema = z.object({
  ...cropBody,
  name: z.string().trim().min(1).max(120).optional(),
});

const listCropQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  season: seasonEnum.optional(),
  status: statusEnum.optional(),
  farmId: optionalId,
  sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'areaAcres', 'sowingDate']).optional(),
  direction: sortDirection,
  from: isoDate.optional(),
  to: isoDate.optional(),
  ...pagination,
});

const cropIdParamSchema = z.object({ cropId: idParam });

const deleteCropQuerySchema = z.object({ force: z.enum(['true', 'false', '1', '0']).optional() });

module.exports = {
  createCropSchema,
  updateCropSchema,
  listCropQuerySchema,
  cropIdParamSchema,
  deleteCropQuerySchema,
};
