import { describe, expect, it } from 'vitest';
import { suits } from '../../src/domain/allergens.js';
import { recipeById, recipes } from '../../src/domain/catalog.js';

const household = (changes) => ({ size: 4, diet: 'any', avoid: [], alsoAvoid: '', ...changes });
const fits = (id, changes) => suits(recipeById(id), household(changes));

describe('suits', () => {
  it('finds allergens inside mixes', () => {
    expect(fits('r_taco_soup', { avoid: ['milk'] })).toBe(false);
    expect(fits('r_taco_soup', { avoid: ['soy'] })).toBe(false);
  });

  it('keeps fish and meat out of a vegetarian kitchen', () => {
    const vegetarian = recipes.filter((recipe) => suits(recipe, household({ diet: 'veg' })));
    expect(vegetarian.length).toBeGreaterThan(20);
    for (const { id, ingredients } of vegetarian) {
      const names = ingredients.map(({ food }) => food).join(', ');
      expect(names, id).not.toMatch(
        /\b(chicken|beef|pork|bacon|salmon|tuna|shrimp|sausage)\b(?! broth)/,
      );
    }
  });

  it('leaves out a food typed by hand', () => {
    expect(fits('r_salmon_veg', { alsoAvoid: 'asparagus' })).toBe(false);
    expect(fits('r_chili', { alsoAvoid: 'asparagus' })).toBe(true);
  });
});
