// Crops domain service.
//
// Owns crop CRUD, search/filter/pagination, farm association and the safe
// deletion policy that protects associated financial history.

const { getRepositories } = require('../repositories');
const { newId } = require('../utils/ids');
const ApiError = require('../utils/ApiError');
const { toSafeNumber } = require('../utils/numbers');
const { SEASONS, CULTIVATION_STATUSES } = require('../constants');

function normalizeCrop(input = {}, existing = {}) {
  const merged = { ...existing, ...input };
  return {
    name: String(merged.name ?? '').trim(),
    variety: String(merged.variety ?? '').trim(),
    season: merged.season || 'rabi',
    cultivationStatus: merged.cultivationStatus || 'planned',
    areaAcres: toSafeNumber(merged.areaAcres),
    location: String(merged.location ?? '').trim(),
    farmName: String(merged.farmName ?? '').trim(),
    farmId: merged.farmId || null,
    imageUrl: String(merged.imageUrl ?? ''),
    sowingDate: merged.sowingDate || null,
    expectedHarvestDate: merged.expectedHarvestDate || null,
  };
}

async function assertFarmOwnership(userId, farmId) {
  if (!farmId) return;
  const { farms } = getRepositories();
  const farm = await farms.findById(farmId, { userId });
  if (!farm) throw ApiError.badRequest('The selected farm does not exist for this user.', { farmId });
}

function seasonYear(crop) {
  const source = crop.sowingDate || crop.createdAt;
  const date = source ? new Date(source) : new Date();
  return Number.isNaN(date.getTime()) ? new Date().getFullYear() : date.getFullYear();
}

/** Keep the crop_seasons table in step with each crop's season + year. */
async function syncCropSeason(userId, crop) {
  const { cropSeasons } = getRepositories();
  const season = crop.season;
  const year = seasonYear(crop);
  const existing = await cropSeasons.findOne({ cropId: crop.id });
  if (existing) {
    return cropSeasons.update(existing.id, {
      season, year, areaAcres: toSafeNumber(crop.areaAcres),
    });
  }
  return cropSeasons.insert({
    id: newId(),
    userId,
    cropId: crop.id,
    season,
    year,
    areaAcres: toSafeNumber(crop.areaAcres),
  });
}

function applyFilters(crops, query = {}) {
  let result = crops;
  if (query.search) {
    const needle = String(query.search).toLowerCase();
    result = result.filter(
      (crop) => crop.name.toLowerCase().includes(needle)
        || crop.variety.toLowerCase().includes(needle)
        || crop.farmName.toLowerCase().includes(needle),
    );
  }
  if (query.season) result = result.filter((crop) => crop.season === query.season);
  if (query.status) result = result.filter((crop) => crop.cultivationStatus === query.status);
  if (query.farmId) result = result.filter((crop) => crop.farmId === query.farmId);
  return result;
}

function sortCrops(crops, { sortBy = 'createdAt', direction = 'desc' } = {}) {
  const dir = direction === 'asc' ? 1 : -1;
  return [...crops].sort((a, b) => {
    const left = a[sortBy];
    const right = b[sortBy];
    if (left === right) return 0;
    if (left === undefined || left === null) return 1;
    if (right === undefined || right === null) return -1;
    return (left > right ? 1 : -1) * dir;
  });
}

async function list(userId, query = {}) {
  const { crops } = getRepositories();
  const rows = await crops.list({ userId }, { orderBy: 'createdAt', direction: 'desc' });
  const filtered = applyFilters(rows, query);
  return sortCrops(filtered, { sortBy: query.sortBy || 'createdAt', direction: query.direction || 'desc' });
}

async function get(userId, cropId) {
  const { crops } = getRepositories();
  const crop = await crops.findById(cropId);
  if (!crop || crop.userId !== userId) throw ApiError.notFound('Crop not found.');
  return crop;
}

async function create(userId, payload) {
  const { crops } = getRepositories();
  await assertFarmOwnership(userId, payload.farmId);
  const created = await crops.insert({ id: newId(), userId, ...normalizeCrop(payload) });
  await syncCropSeason(userId, created);
  return created;
}

async function update(userId, cropId, patch) {
  const { crops } = getRepositories();
  const existing = await crops.findById(cropId);
  if (!existing || existing.userId !== userId) throw ApiError.notFound('Crop not found.');
  if (patch.farmId !== undefined) await assertFarmOwnership(userId, patch.farmId);

  const updated = await crops.update(cropId, normalizeCrop(patch, existing), { userId });
  await syncCropSeason(userId, updated);
  return updated;
}

async function transactionCounts(cropId) {
  const { expenses, sales } = getRepositories();
  return {
    expenses: await expenses.count({ cropId }),
    sales: await sales.count({ cropId }),
  };
}

/**
 * Delete a crop. Financial history is never removed implicitly: if expenses or
 * sales reference the crop the caller must pass `force` to confirm.
 */
async function remove(userId, cropId, { force = false } = {}) {
  const { crops, expenses, sales, cropSeasons } = getRepositories();
  const existing = await crops.findById(cropId);
  if (!existing || existing.userId !== userId) throw ApiError.notFound('Crop not found.');

  const counts = await transactionCounts(cropId);
  const hasHistory = counts.expenses > 0 || counts.sales > 0;
  if (hasHistory && !force) {
    throw ApiError.conflict(
      'This crop has associated expenses or sales. Confirm deletion to remove them too.',
      { cropId, ...counts, requiresConfirmation: true },
    );
  }

  if (hasHistory) {
    await expenses.removeWhere({ cropId, userId });
    await sales.removeWhere({ cropId, userId });
  }
  await cropSeasons.removeWhere({ cropId, userId });
  await crops.remove(cropId, { userId });
  return { deleted: true, removedTransactions: counts };
}

async function summary(userId) {
  const rows = await list(userId, {});
  const active = rows.filter((crop) => crop.cultivationStatus !== 'harvested');
  return {
    total: rows.length,
    active: active.length,
    totalAreaAcres: rows.reduce((sum, crop) => sum + toSafeNumber(crop.areaAcres), 0),
    bySeason: SEASONS.reduce((acc, season) => {
      acc[season] = rows.filter((crop) => crop.season === season).length;
      return acc;
    }, {}),
    byStatus: CULTIVATION_STATUSES.reduce((acc, status) => {
      acc[status] = rows.filter((crop) => crop.cultivationStatus === status).length;
      return acc;
    }, {}),
  };
}

module.exports = {
  list, get, create, update, remove, summary, normalizeCrop, syncCropSeason,
};
