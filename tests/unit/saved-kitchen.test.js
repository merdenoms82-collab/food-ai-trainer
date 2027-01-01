import { describe, expect, it } from 'vitest';
import savedKitchen from '../fixtures/saved-kitchen.json' with { type: 'json' };
import { createBackup, parseBackup } from '../../src/state/backup.js';
import { fromStored, toStored } from '../../src/state/schema.js';
import { emptyKitchen } from '../../src/state/store.js';

const load = (stored) => ({ ...emptyKitchen(), ...fromStored(stored) });

describe('the stored format', () => {
  it('keeps every field of a kitchen from the first version', () => {
    expect(toStored(load(savedKitchen))).toEqual(savedKitchen);
  });

  it('reads a kitchen with only a pantry and a plan', () => {
    const kitchen = load({ pantry: [{ k: 'eggs', q: 6 }], plan: {} });
    expect(kitchen.pantry).toEqual([{ food: 'eggs', quantity: 6, useBy: null }]);
    expect(kitchen.budget).toBe(60);
  });
});

describe('backups', () => {
  it('come back unchanged', () => {
    const kitchen = load(savedKitchen);
    const restored = { ...emptyKitchen(), ...parseBackup(createBackup(kitchen)) };
    expect(toStored(restored)).toEqual(savedKitchen);
  });

  it('keep nights that are out, open or for leftovers', () => {
    const plan = { '2026-12-31': 'out', '2027-01-01': 'open', '2027-01-02': 'L:r_chili' };
    const backup = createBackup(load({ ...savedKitchen, plan }));
    expect(parseBackup(backup).meals.dinner).toEqual(plan);
  });

  it.each(['', 'hello', '{"nope":1}', '[]', 'null', '{"pantry":[]}'])('refuse %j', (contents) => {
    expect(parseBackup(contents)).toBeNull();
  });
});
