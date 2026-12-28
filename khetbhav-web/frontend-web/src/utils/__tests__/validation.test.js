import { describe, it, expect } from 'vitest';
import {
  validateCrop,
  validateExpense,
  validateSale,
  validateAlert,
  validateMandiPrice,
  validateProfile,
} from '../validation';

describe('validateCrop', () => {
  const base = {
    name: 'Wheat',
    season: 'rabi',
    areaAcres: '3.5',
    sowingDate: '2026-11-12',
    expectedHarvestDate: '2027-03-18',
    cultivationStatus: 'growing',
  };

  it('accepts a complete crop', () => {
    expect(validateCrop(base).valid).toBe(true);
  });

  it('rejects an empty crop with every required error', () => {
    const result = validateCrop({});
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBe('validation.cropNameRequired');
    expect(result.errors.season).toBe('validation.seasonRequired');
    expect(result.errors.areaAcres).toBe('validation.areaRequired');
    expect(result.errors.sowingDate).toBe('validation.sowingDateRequired');
    expect(result.errors.cultivationStatus).toBe('validation.statusRequired');
  });

  it('rejects a harvest date before the sowing date', () => {
    const result = validateCrop({ ...base, expectedHarvestDate: '2026-01-01' });
    expect(result.errors.expectedHarvestDate).toBe('validation.harvestBeforeSowing');
  });

  it('rejects an unrealistic area', () => {
    expect(validateCrop({ ...base, areaAcres: '5000' }).errors.areaAcres).toBe('validation.areaTooLarge');
  });
});

describe('validateExpense', () => {
  const base = {
    cropId: 'c1',
    categoryId: 'seeds',
    description: 'Urea',
    amount: '1200',
    date: '2026-07-01',
  };

  it('accepts a valid expense', () => {
    expect(validateExpense(base).valid).toBe(true);
  });

  it('rejects a non-positive amount', () => {
    expect(validateExpense({ ...base, amount: '0' }).errors.amount).toBe('validation.amountRequired');
    expect(validateExpense({ ...base, amount: '-5' }).errors.amount).toBe('validation.amountRequired');
  });

  it('requires a crop and a category', () => {
    const result = validateExpense({ ...base, cropId: '', categoryId: '' });
    expect(result.errors.cropId).toBe('validation.cropRequired');
    expect(result.errors.categoryId).toBe('validation.categoryRequired');
  });
});

describe('validateSale', () => {
  const base = {
    cropId: 'c1',
    quantity: '10',
    unit: 'qtl',
    pricePerUnit: '2450',
    date: '2026-08-05',
  };

  it('accepts a valid sale', () => {
    expect(validateSale(base).valid).toBe(true);
  });

  it('requires a positive quantity and price', () => {
    const result = validateSale({ cropId: 'c1', date: '2026-08-05' });
    expect(result.errors.quantity).toBe('validation.quantityRequired');
    expect(result.errors.pricePerUnit).toBe('validation.priceRequired');
    expect(result.errors.unit).toBe('validation.unitRequired');
  });
});

describe('validateAlert', () => {
  const base = { cropName: 'Onion', mandi: 'Lasalgaon APMC', condition: 'above', targetPrice: '2500' };

  it('accepts a valid alert', () => {
    expect(validateAlert(base).valid).toBe(true);
  });

  it('requires a commodity, mandi, condition and positive target', () => {
    const result = validateAlert({});
    expect(result.errors.cropName).toBe('validation.commodityRequired');
    expect(result.errors.mandi).toBe('validation.mandiRequired');
    expect(result.errors.condition).toBe('validation.conditionRequired');
    expect(result.errors.targetPrice).toBe('validation.targetPriceRequired');
  });
});

describe('validateMandiPrice', () => {
  const base = { mandi: 'Sinnar APMC', commodity: 'Onion', modalPrice: '2400' };

  it('accepts a valid manual price', () => {
    expect(validateMandiPrice(base).valid).toBe(true);
  });

  it('rejects a maximum lower than the minimum', () => {
    const result = validateMandiPrice({ ...base, minPrice: '2600', maxPrice: '2100' });
    expect(result.errors.maxPrice).toBe('validation.maxLessThanMin');
  });

  it('requires a modal price', () => {
    expect(validateMandiPrice({ mandi: 'X', commodity: 'Onion' }).errors.modalPrice).toBe(
      'validation.modalPriceRequired'
    );
  });
});

describe('validateProfile', () => {
  it('accepts a valid profile', () => {
    expect(validateProfile({ name: 'Vinay', email: 'a@b.com', mobile: '+91 98230 45120', totalLandAcres: '8.5' }).valid).toBe(true);
  });

  it('rejects an invalid email and mobile', () => {
    const result = validateProfile({ name: 'Vinay', email: 'not-an-email', mobile: 'abc' });
    expect(result.errors.email).toBe('validation.emailInvalid');
    expect(result.errors.mobile).toBe('validation.mobileInvalid');
  });

  it('requires a name', () => {
    expect(validateProfile({}).errors.name).toBe('validation.nameRequired');
  });
});
