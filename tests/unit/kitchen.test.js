import { beforeEach, describe, expect, it } from 'vitest';
import { recipeChanges } from '../../src/data/recipe-versions.js';
import { suits } from '../../src/domain/allergens.js';
import { canServe, foods, recipeById, recipes } from '../../src/domain/catalog.js';
import { parseFoods } from '../../src/domain/food-parser.js';
import { expiredItems, logMeal, removeExpired } from '../../src/domain/pantry.js';
import { totalSaved } from '../../src/domain/savings.js';
import {
  buyStaple,
  haveExtra,
  haveStaple,
  staplesIn,
  staplesToCheck,
} from '../../src/domain/staples.js';
import { daysFromToday, today } from '../../src/lib/dates.js';
import { parseBackup } from '../../src/state/backup.js';
import { fromStored, toStored } from '../../src/state/schema.js';
import { applyHousehold, emptyKitchen, store, useKitchen } from '../../src/state/store.js';

const open = (changes = {}) =>
  useKitchen({
    ...emptyKitchen(),
    household: { size: 2, avoid: [], diet: 'any', alsoAvoid: '' },
    ...changes,
  });
const again = () => fromStored(JSON.parse(JSON.stringify(toStored(store.kitchen))));

beforeEach(() => open());

describe('savings', () => {
  const dinner = (date, saved) => ({ date, saved, recipeId: 'r_chili', meal: 'dinner' });

  it('counts one dinner a week until told otherwise', () => {
    // The first two are in one week, the third in the next.
    store.kitchen.cooked = [
      dinner('2026-12-16', 10),
      dinner('2026-12-14', 12),
      dinner('2026-12-21', 15),
      { ...dinner('2026-12-22', 50), meal: 'lunch' },
    ];
    expect(totalSaved()).toBe(27);
    store.kitchen.takeout = { nights: 2, price: 10 };
    expect(totalSaved()).toBe(37);
    store.kitchen.takeout.nights = 0;
    expect(totalSaved()).toBe(0);
  });
});

describe('staples', () => {
  it('tells spices on one line apart and skips salt', () => {
    const keys = (label) => staplesIn({ food: 'spice', label }).map(({ key }) => key);
    expect(keys('Chili Powder, Cumin & Oregano')).toEqual([
      'spice:chili powder',
      'spice:cumin',
      'spice:oregano',
    ]);
    expect(keys('Salt & Pepper')).toEqual([]);
  });

  it('asks once, and again after someone runs out', () => {
    const recipe = recipeById('r_chili');
    const [first, ...others] = staplesToCheck([recipe]);
    haveStaple(first.key);
    expect(staplesToCheck([recipe])).toHaveLength(others.length);
    useKitchen(again());
    expect(staplesToCheck([recipe])).toHaveLength(others.length);
    buyStaple(first);
    expect(store.kitchen.extras).toEqual([{ name: first.name, staple: first.key }]);
    haveStaple(first.key);
    expect(store.kitchen.extras).toEqual([]);
  });

  it('reads a shopping list written before spices were told apart', () => {
    const line = 'spice:Chili Powder, Cumin & Oregano';
    store.kitchen.extras = [{ name: 'Chili Powder, Cumin & Oregano', staple: line }];
    const isCumin = ({ key }) => key === 'spice:cumin';
    const recipe = { name: 'Chili', ingredients: [{ food: 'spice', label: 'Cumin' }] };
    expect(staplesToCheck([recipe]).some(isCumin)).toBe(false);
    haveExtra(line);
    expect(store.kitchen.staples['spice:cumin']).toBe(true);
    expect(store.kitchen.extras).toEqual([]);
  });

  it('gives every staple line a readable name', () => {
    for (const { ingredients, id } of recipes) {
      for (const { name } of ingredients.flatMap(staplesIn)) {
        expect(name, id).toMatch(/^[^()]{2,40}$/);
      }
    }
  });
});

describe('days away', () => {
  const plan = () => ({
    [daysFromToday(-8)]: 'r_chili',
    [daysFromToday(-4)]: 'r_chili',
    [daysFromToday(-3)]: 'r_penne_arrabbiata',
    [daysFromToday(-1)]: 'r_chili',
  });

  it('asks about the dinners in between', () => {
    open({ meals: { ...emptyKitchen().meals, dinner: plan() } });
    const dates = () => store.kitchen.missedDinners.map(({ date }) => date);
    expect(dates()).toEqual([daysFromToday(-3), daysFromToday(-4)]);
    expect(store.kitchen.lastDinner.date).toBe(daysFromToday(-1));
    useKitchen(again());
    expect(dates()).toEqual([daysFromToday(-3), daysFromToday(-4)]);
    logMeal(recipeById('r_chili'), daysFromToday(-4), 'dinner');
    expect(dates()).toEqual([daysFromToday(-3)]);
    store.kitchen.missedDinners = [];
    useKitchen(again());
    expect(dates()).toEqual([]);
  });

  it('clears food past its date', () => {
    const item = (food, useBy) => ({ food, quantity: 1, useBy });
    store.kitchen.pantry = [
      item('chicken', daysFromToday(-1)),
      item('milk', today()),
      item('rice', null),
    ];
    expect(expiredItems()).toHaveLength(1);
    removeExpired();
    expect(store.kitchen.pantry.map(({ food }) => food)).toEqual(['milk', 'rice']);
  });
});

describe('food names', () => {
  it('counts yolks as eggs, also in a kitchen saved before', () => {
    expect(foods['egg yolks']).toBeUndefined();
    expect(
      fromStored({ ...toStored(store.kitchen), pantry: [{ k: 'egg yolks', q: 4 }] }).pantry,
    ).toEqual([{ food: 'eggs', quantity: 4, useBy: null }]);
  });

  it('does not take almond flour for almonds and flour', () => {
    expect(parseFoods('almond flour').filter(({ food }) => food)).toEqual([]);
  });
});

describe('recipe versions', () => {
  for (const [id, changes] of Object.entries(recipeChanges)) {
    for (const change of changes) {
      it(`${id} ${change.note}`, () => {
        const { record } = recipeById(id);
        const labels = record.ingredients.map(({ label }) => label);
        expect(labels).toEqual(
          expect.arrayContaining([...(change.drop ?? []), ...Object.keys(change.swap ?? {})]),
        );
        const steps = record.steps.join('\n');
        for (const [from] of change.steps) expect(steps).toContain(from);

        const household = { size: 2, avoid: [change.without], diet: 'any', alsoAvoid: '' };
        expect(suits(recipeById(id), household)).toBe(false);
        expect(canServe(recipeById(id), household)).toBe(true);
        open({ household });
        expect(recipeById(id).changes).toBe(change.note);
        expect(suits(recipeById(id), household)).toBe(true);
      });
    }
  }

  it('goes back to the published recipe for everyone else', () => {
    const { name, allergens } = recipeById('r_avocado_toast_eggs');
    store.kitchen.household.diet = 'vegan';
    applyHousehold();
    expect(recipeById('r_avocado_toast_eggs').name).toBe('Avocado Toast');
    store.kitchen.household.diet = 'any';
    applyHousehold();
    expect(recipeById('r_avocado_toast_eggs')).toMatchObject({ name, allergens, changes: '' });
  });
});

it('cleans the newer fields of a backup', () => {
  const stored = {
    ...toStored(store.kitchen),
    missed: [{ d: 'x', id: 'r_chili' }, { d: today(), id: 5 }, 3],
    have: { 'olive oil': 1 },
    out: { n: 99, p: -4 },
  };
  const result = parseBackup(JSON.stringify(stored));
  const kitchen = result.kitchen ?? result;
  expect(kitchen).toMatchObject({
    missedDinners: [],
    staples: { 'olive oil': true },
    takeout: { nights: 7, price: 1 },
  });
});
