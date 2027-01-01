import { foodRecords } from '../data/foods.js';
import { recipeRecords } from '../data/recipes/index.js';
import { capitalize, countOf, round2 } from '../lib/text.js';
import { findAllergens, findPossibleAllergens } from './allergens.js';

/** @type {Record<string, import('../types.js').Food>} */
export const foods = { ...foodRecords };

/** @type {import('../types.js').Recipe[]} */
export const recipes = [];

/** @type {Map<string, import('../types.js').Recipe>} */
const recipesById = new Map();

export const isFood = (name) => Object.hasOwn(foods, name);
export const recipeById = (id) => recipesById.get(id);

/** Price of the amount a recipe uses. Staples count too: nobody has to buy them, but they get used up. */
const ingredientCost = ({ food, amount }) => {
  const { price, packSize } = foods[food];
  return ((amount || 0) * price) / packSize;
};

function addRecipe(record) {
  const homeCost = record.ingredients.reduce((sum, item) => sum + ingredientCost(item), 0);
  const allergens = findAllergens(record, foods);
  const recipe = {
    ...record,
    allergens,
    possibleAllergens: findPossibleAllergens(record, foods, allergens),
    original: {
      ingredients: record.ingredients,
      steps: record.steps,
      homeCost: record.family ? homeCost : round2(homeCost),
    },
  };
  recipes.push(recipe);
  recipesById.set(recipe.id, recipe);
}

recipeRecords.forEach(addRecipe);

/** Foods a family recipe introduced. Their price is a guess. */
export function addCustomFood(name, { unit, price }) {
  if (!isFood(name)) foods[name] = { unit, packSize: 1, price, aisle: 'Cupboard', custom: true };
}

/**
 * Brings the catalog in line with the family recipes saved in a kitchen.
 *
 * @param {Pick<import('../types.js').Kitchen, 'familyRecipes' | 'customFoods'>} kitchen
 */
export function syncFamilyRecipes({ familyRecipes, customFoods }) {
  for (const [name, food] of Object.entries(customFoods)) addCustomFood(name, food);

  for (let i = recipes.length - 1; i >= 0; i--) {
    if (!recipes[i].family) continue;
    recipesById.delete(recipes[i].id);
    recipes.splice(i, 1);
  }
  for (const saved of familyRecipes) {
    addRecipe({
      id: saved.id,
      name: saved.name,
      category: saved.category,
      minutes: saved.minutes,
      restaurantPrice: 0,
      ingredients: saved.ingredients.filter((item) => isFood(item.food)),
      steps: saved.steps.length ? saved.steps : ['Cook it the way you always do.'],
      source: { servings: saved.servings },
      family: true,
      deleted: saved.deleted,
    });
  }
}

export const isSideDish = (recipe) => recipe.category === 'side' || recipe.category === 'sauce';
export const isMainDish = (recipe) => !isSideDish(recipe) && recipe.category !== 'breakfast';
export const usesFood = (recipe, food) => recipe.ingredients.some((item) => item.food === food);
export const amountOf = (recipe, food) =>
  recipe.ingredients.reduce((sum, item) => sum + (item.food === food ? item.amount || 0 : 0), 0);

/** Dollars kept by cooking a recipe instead of ordering it. */
export const savingsOf = (recipe) =>
  Math.round(recipe.restaurantCost) - Math.round(recipe.homeCost);

export const foodTitle = (food) => (food === 'spice' ? 'Salt and pepper' : capitalize(food));

const IRREGULAR_PLURALS = { box: 'boxes', loaf: 'loaves', bunch: 'bunches' };
const UNCHANGED_UNITS = ['oz', 'lb', 'tsp', 'tbsp'];
const pluralUnit = (unit) => IRREGULAR_PLURALS[unit] || `${unit}s`;

/** "2 cups", or just "2" for food counted by the piece. */
export function quantityLabel(food, quantity) {
  const { unit } = foods[food];
  const count = round2(quantity);
  if (unit === 'whole') return String(count);
  return countOf(count, unit, UNCHANGED_UNITS.includes(unit) ? unit : pluralUnit(unit));
}

/** What to look for at the store: "1 head" of garlic rather than "10 cloves". */
export function packLabel(food, packs) {
  const { soldAs, packSize } = foods[food];
  const contents = quantityLabel(food, packs * packSize);
  if (!soldAs) return contents;
  const label = countOf(packs, soldAs, soldAs === 'dozen' ? soldAs : pluralUnit(soldAs));
  return /broth|^rice$/.test(food) ? `${label} (${contents})` : label;
}
