import { describe, expect, it } from 'vitest';
import { readAlsoAvoid, suits, unknownAvoided } from '../../src/domain/allergens.js';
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

describe('typed leave-outs', () => {
  it.each([
    ['dairy', 'milk'],
    ['no milk', 'milk'],
    ['lactose intolerant', 'milk'],
    ['cheese', 'milk'],
    ['gluten-free', 'wheat'],
    ['celiac', 'wheat'],
    ['tree nuts', 'nuts'],
    ['almonds', 'nuts'],
    ['allergic to peanuts', 'peanuts'],
    ['shellfish', 'shellfish'],
    ['prawns', 'shellfish'],
    ['egg allergy', 'eggs'],
    ['soya', 'soy'],
    ['tahini', 'sesame'],
    ['fish', 'fish'],
  ])('leaves out at least as much for "%s" as its button does', (typed, allergen) => {
    const byButton = household({ avoid: [allergen] });
    const byHand = household({ alsoAvoid: typed });
    const missed = recipes.filter((recipe) => suits(recipe, byHand) && !suits(recipe, byButton));
    expect(missed.map(({ name }) => name)).toEqual([]);
  });

  it('reads a list written any way', () => {
    const read = (alsoAvoid) => readAlsoAvoid({ alsoAvoid }).flatMap(({ excludes }) => excludes);
    expect(read('Dairy, gluten')).toEqual(['milk', 'wheat']);
    expect(read('nuts & seafood')).toEqual(['peanuts', 'nuts', 'fish', 'shellfish']);
    expect(read('dairy gluten')).toEqual(['milk', 'wheat']);
    expect(read('coconut milk, eggplant, oyster mushrooms, butternut squash')).toEqual([]);
  });

  it('names the words that leave nothing out', () => {
    const unknown = (alsoAvoid) => unknownAvoided({ alsoAvoid }, recipes);
    expect(unknown('dairy, sulfites, mushrooms, glutin')).toEqual(['sulfites', 'glutin']);
    expect(unknown('no mushrooms')).toEqual([]);
    expect(unknown('')).toEqual([]);
  });
});
