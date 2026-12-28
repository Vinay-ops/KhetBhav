// CRUD workflow tests for the development data provider.
// These exercise the same service layer the UI uses, so a regression in
// create/update/delete (or sale amount derivation) is caught here.

import { describe, it, expect } from 'vitest';
import { cropsService } from '../crops/cropsService';
import { diaryService } from '../diary/diaryService';
import { alertsService } from '../alerts/alertsService';
import { settingsService } from '../settings/settingsService';

describe('cropsService CRUD', () => {
  it('creates, reads, updates and removes a crop', async () => {
    const created = await cropsService.create({
      name: 'Test Maize',
      variety: 'Sweet',
      season: 'kharif',
      areaAcres: 2,
      sowingDate: '2026-06-01',
      cultivationStatus: 'sown',
    });
    expect(created.id).toBeTruthy();
    expect(created.name).toBe('Test Maize');
    expect(created.areaAcres).toBe(2);

    const listed = await cropsService.list();
    expect(listed.some((crop) => crop.id === created.id)).toBe(true);

    const fetched = await cropsService.get(created.id);
    expect(fetched.name).toBe('Test Maize');

    const updated = await cropsService.update(created.id, { name: 'Updated Maize' });
    expect(updated.name).toBe('Updated Maize');

    const removed = await cropsService.remove(created.id);
    expect(removed).toBe(true);

    const afterRemove = await cropsService.list();
    expect(afterRemove.some((crop) => crop.id === created.id)).toBe(false);
  });
});

describe('diaryService CRUD and amount derivation', () => {
  it('derives a sale amount from quantity × price', async () => {
    const sale = await diaryService.create({
      type: 'income',
      cropId: 'crop-onion',
      quantity: 10,
      unit: 'qtl',
      pricePerUnit: 2450,
      date: '2026-08-05',
      mandi: 'Lasalgaon APMC',
    });
    expect(sale.amount).toBe(24500);
    expect(sale.categoryId).toBe('crop-sale');
    await diaryService.remove(sale.id);
  });

  it('stores an expense amount as entered and removes it cleanly', async () => {
    const expense = await diaryService.create({
      type: 'expense',
      cropId: 'crop-onion',
      categoryId: 'seeds',
      description: 'Urea 2 bags',
      amount: 1200,
      date: '2026-07-01',
    });
    expect(expense.amount).toBe(1200);
    expect(expense.categoryId).toBe('seeds');

    const before = (await diaryService.list()).length;
    await diaryService.remove(expense.id);
    const after = (await diaryService.list()).length;
    expect(after).toBe(before - 1);
  });

  it('recomputes the sale amount when quantity or price changes', async () => {
    const sale = await diaryService.create({
      type: 'income',
      cropId: 'crop-onion',
      quantity: 10,
      unit: 'qtl',
      pricePerUnit: 2450,
      date: '2026-08-05',
    });
    const updated = await diaryService.update(sale.id, { quantity: 5, pricePerUnit: 2000 });
    expect(updated.amount).toBe(10000);
    await diaryService.remove(sale.id);
  });
});

describe('alertsService CRUD', () => {
  it('creates, toggles and removes an alert', async () => {
    const alert = await alertsService.create({
      cropName: 'Onion',
      mandi: 'Lasalgaon APMC',
      condition: 'above',
      targetPrice: 2500,
      currentPrice: 2450,
    });
    expect(alert.id).toBeTruthy();
    expect(alert.enabled).toBe(true);

    const disabled = await alertsService.update(alert.id, { enabled: false });
    expect(disabled.enabled).toBe(false);

    const removed = await alertsService.remove(alert.id);
    expect(removed).toBe(true);

    const list = await alertsService.list();
    expect(list.some((item) => item.id === alert.id)).toBe(false);
  });

  it('exposes seeded alert history', async () => {
    const history = await alertsService.listHistory();
    expect(Array.isArray(history)).toBe(true);
    expect(history.length).toBeGreaterThan(0);
  });
});

describe('settingsService profile', () => {
  it('reads and updates the profile without dropping fields', async () => {
    const profile = await settingsService.getProfile();
    expect(profile.name).toBeTruthy();

    const updated = await settingsService.updateProfile({ village: 'Test Village' });
    expect(updated.village).toBe('Test Village');
    expect(updated.name).toBe(profile.name);
  });
});
