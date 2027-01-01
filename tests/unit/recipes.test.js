import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { foods, recipes } from '../../src/domain/catalog.js';
import { temperaturesFor } from '../../src/domain/temperatures.js';

const photoFile = (id) => {
  const name = id.replace(/^r_/, '').replaceAll('_', '-');
  return new URL(`../../public/images/recipes/${name}.jpg`, import.meta.url);
};

describe('the recipe collection', () => {
  it('has unique ids', () => {
    expect(new Set(recipes.map(({ id }) => id)).size).toBe(recipes.length);
  });

  it.each(recipes.map((recipe) => [recipe.id, recipe]))('%s is complete', (_, recipe) => {
    expect(recipe.steps.length).toBeGreaterThan(0);
    expect(recipe.minutes).toBeGreaterThan(0);
    for (const { food } of recipe.ingredients) expect(foods).toHaveProperty([food]);
    expect(recipe.photo.credit).toBeTruthy();
    expect(existsSync(photoFile(recipe.id))).toBe(true);
  });

  it('gives a safe temperature for poultry', () => {
    const roast = recipes.find(({ id }) => id === 'r_baked_drumsticks');
    expect(JSON.stringify(temperaturesFor(roast))).toContain('165');
  });
});
