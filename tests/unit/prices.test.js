import { describe, expect, it } from 'vitest';
import { foods, recipeById, recipes, savingsOf } from '../../src/domain/catalog.js';
import { scaleRecipes } from '../../src/domain/scaling.js';

describe('prices', () => {
  it('gives every food a price and a pack size', () => {
    for (const [name, { price, packSize }] of Object.entries(foods)) {
      expect(price, name).toBeGreaterThan(0);
      expect(packSize, name).toBeGreaterThan(0);
    }
  });

  it('counts staples in what a dish costs', () => {
    const { original } = recipeById('r_basil_pesto');
    const oil = original.ingredients.find(({ food }) => food === 'olive oil');
    const { price, packSize } = foods['olive oil'];
    expect(original.homeCost).toBeGreaterThanOrEqual((oil.amount * price) / packSize);
  });

  it('charges for the people who eat, not for the whole pot', () => {
    scaleRecipes(2, {});
    const forTwo = recipeById('r_chili').homeCost;
    scaleRecipes(4, {});
    expect(recipeById('r_chili').homeCost).toBeCloseTo(forTwo * 2, 1);
  });

  it('never claims a meal costs more at home than out', () => {
    scaleRecipes(4, {});
    for (const recipe of recipes) expect(savingsOf(recipe), recipe.id).toBeGreaterThanOrEqual(0);
  });
});
