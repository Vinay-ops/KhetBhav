// Form validation helpers. Each validator returns a uniform result object:
//   { valid: boolean, errors: { [field]: messageKey }, firstError: string|null }
// Messages are translation keys resolved by the caller (t(errors[field])).

import { toSafeNumber, isPositiveNumber } from './number';
import { parseDate } from './format';

export function required(value) {
  return value !== null && value !== undefined && String(value).trim().length > 0;
}

function buildResult(errors) {
  const keys = Object.keys(errors);
  return { valid: keys.length === 0, errors, firstError: keys.length ? errors[keys[0]] : null };
}

export function validateCrop(values = {}) {
  const errors = {};
  if (!required(values.name)) errors.name = 'validation.cropNameRequired';
  if (!required(values.season)) errors.season = 'validation.seasonRequired';
  if (!isPositiveNumber(values.areaAcres)) errors.areaAcres = 'validation.areaRequired';
  else if (toSafeNumber(values.areaAcres) > 1000) errors.areaAcres = 'validation.areaTooLarge';
  if (!required(values.sowingDate)) errors.sowingDate = 'validation.sowingDateRequired';
  else if (!parseDate(values.sowingDate)) errors.sowingDate = 'validation.dateInvalid';

  if (required(values.expectedHarvestDate)) {
    const harvest = parseDate(values.expectedHarvestDate);
    const sowing = parseDate(values.sowingDate);
    if (!harvest) errors.expectedHarvestDate = 'validation.dateInvalid';
    else if (sowing && harvest < sowing) errors.expectedHarvestDate = 'validation.harvestBeforeSowing';
  }
  if (!required(values.cultivationStatus)) errors.cultivationStatus = 'validation.statusRequired';
  return buildResult(errors);
}

export function validateExpense(values = {}) {
  const errors = {};
  if (!required(values.cropId)) errors.cropId = 'validation.cropRequired';
  if (!required(values.categoryId)) errors.categoryId = 'validation.categoryRequired';
  if (!required(values.description)) errors.description = 'validation.descriptionRequired';
  if (!isPositiveNumber(values.amount)) errors.amount = 'validation.amountRequired';
  else if (toSafeNumber(values.amount) > 100000000) errors.amount = 'validation.amountTooLarge';
  if (!required(values.date)) errors.date = 'validation.dateRequired';
  else if (!parseDate(values.date)) errors.date = 'validation.dateInvalid';
  return buildResult(errors);
}

export function validateSale(values = {}) {
  const errors = {};
  if (!required(values.cropId)) errors.cropId = 'validation.cropRequired';
  if (!isPositiveNumber(values.quantity)) errors.quantity = 'validation.quantityRequired';
  if (!required(values.unit)) errors.unit = 'validation.unitRequired';
  if (!isPositiveNumber(values.pricePerUnit)) errors.pricePerUnit = 'validation.priceRequired';
  if (!required(values.date)) errors.date = 'validation.dateRequired';
  else if (!parseDate(values.date)) errors.date = 'validation.dateInvalid';
  return buildResult(errors);
}

export function validateAlert(values = {}) {
  const errors = {};
  if (!required(values.cropName)) errors.cropName = 'validation.commodityRequired';
  if (!required(values.mandi)) errors.mandi = 'validation.mandiRequired';
  if (!required(values.condition)) errors.condition = 'validation.conditionRequired';
  if (!isPositiveNumber(values.targetPrice)) errors.targetPrice = 'validation.targetPriceRequired';
  return buildResult(errors);
}

export function validateMandiPrice(values = {}) {
  const errors = {};
  if (!required(values.mandi)) errors.mandi = 'validation.mandiRequired';
  if (!required(values.commodity)) errors.commodity = 'validation.commodityRequired';
  if (!isPositiveNumber(values.modalPrice)) errors.modalPrice = 'validation.modalPriceRequired';
  if (values.minPrice !== undefined && values.minPrice !== '' && !isPositiveNumber(values.minPrice)) {
    errors.minPrice = 'validation.priceInvalid';
  }
  if (values.maxPrice !== undefined && values.maxPrice !== '' && !isPositiveNumber(values.maxPrice)) {
    errors.maxPrice = 'validation.priceInvalid';
  }
  if (
    isPositiveNumber(values.minPrice) &&
    isPositiveNumber(values.maxPrice) &&
    toSafeNumber(values.minPrice) > toSafeNumber(values.maxPrice)
  ) {
    errors.maxPrice = 'validation.maxLessThanMin';
  }
  return buildResult(errors);
}

export function validateProfile(values = {}) {
  const errors = {};
  if (!required(values.name)) errors.name = 'validation.nameRequired';
  if (required(values.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = 'validation.emailInvalid';
  }
  if (required(values.mobile) && !/^[+0-9\s-]{7,}$/.test(values.mobile)) {
    errors.mobile = 'validation.mobileInvalid';
  }
  if (values.totalLandAcres !== undefined && values.totalLandAcres !== '') {
    if (!isPositiveNumber(values.totalLandAcres)) errors.totalLandAcres = 'validation.landRequired';
  }
  return buildResult(errors);
}
