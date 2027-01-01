import { describe, expect, it } from 'vitest';
import { recipeById, recipes } from '../../src/domain/catalog.js';
import { scaleAmount, scaleRecipes, scaleStep } from '../../src/domain/scaling.js';

describe('scaling', () => {
  it('doubles amounts as a cook would write them', () => {
    expect(scaleAmount('1/2 cup', 2)).toBe('1 cup');
    expect(scaleAmount('1 1/2 lb', 2)).toBe('3 lb');
  });

  it('leaves times and temperatures alone', () => {
    expect(scaleStep('Bake at 400 degrees for 20 minutes.', 2)).toBe(
      'Bake at 400 degrees for 20 minutes.',
    );
  });

  it('leaves the size of one piece alone', () => {
    expect(scaleStep('Shape into about 32 balls, about 2 tbsp each.', 2)).toBe(
      'Shape into about 64 balls, about 2 tbsp each.',
    );
    expect(scaleStep('Heat 1 tsp oil for each egg.', 2)).toBe('Heat 1 tsp oil for each egg.');
    expect(scaleStep('Spread about 6 tbsp sauce over the dough.', 2)).toBe(
      'Spread about 6 tbsp sauce over the dough.',
    );
  });

  it('feeds the household', () => {
    for (const people of [1, 2, 6]) {
      scaleRecipes(people, {});
      for (const recipe of recipes)
        expect(recipe.servingsMade, recipe.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('uses the batch a person chose', () => {
    scaleRecipes(4, { r_chili: 2 });
    expect(recipeById('r_chili').batch).toBe(2);
  });
});
