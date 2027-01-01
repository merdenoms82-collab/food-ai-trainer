import { foodRecords } from '../data/foods.js';
import { recipeChanges } from '../data/recipe-versions.js';
import { recipeRecords } from '../data/recipes/index.js';
import { capitalize, countOf, round2 } from '../lib/text.js';
import { excludedBy, findAllergens, findPossibleAllergens, suits } from './allergens.js';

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

/** What is worked out from a recipe's name, ingredients and steps. */
function readRecord(record) {
  const homeCost = record.ingredients.reduce((sum, item) => sum + ingredientCost(item), 0);
  const allergens = findAllergens(record, foods);
  return {
    name: record.name,
    allergens,
    possibleAllergens: findPossibleAllergens(record, foods, allergens),
    temperatures: record.temperatures,
    changes: '',
    original: {
      ingredients: record.ingredients,
      steps: record.steps,
      homeCost: record.family ? homeCost : round2(homeCost),
    },
  };
}

function applyChange(record, { name, drop = [], swap = {}, steps = [], without }) {
  const rewrite = (step) => steps.reduce((text, [from, to]) => text.replace(from, to), step);
  return {
    ...record,
    name: name ?? record.name,
    ingredients: record.ingredients
      .filter(({ label }) => !drop.includes(label))
      .map((item) => ({ ...item, ...swap[item.label] })),
    steps: record.steps.map(rewrite).filter(Boolean),
    temperatures:
      without === 'eggs'
        ? record.temperatures?.filter(({ item }) => !/egg/i.test(item))
        : record.temperatures,
  };
}

/**
 * A recipe the way a household can eat it. Where the published one does not suit, listed
 * toppings are left off and plain swaps made, if that is enough to make it fit.
 */
export function versionFor(recipe, household) {
  const { record } = recipe;
  const published = readRecord(record);
  const excluded = excludedBy(household);
  const changes = (recipeChanges[record.id] ?? []).filter(({ without }) =>
    excluded.includes(without),
  );
  if (!changes.length) return published;
  const changed = readRecord(changes.reduce(applyChange, record));
  if (!suits(changed, household)) return published;
  return { ...changed, changes: changes.map(({ note }) => note).join(' and ') };
}

/** Whether a household can eat a recipe as published, or with its listed changes. */
export const canServe = (recipe, household) =>
  suits(recipeChanges[recipe.id] ? versionFor(recipe, household) : recipe, household);

/** Puts the household's version of every recipe in use. Sizing comes after this. */
export function useVersions(household) {
  for (const recipe of recipes) {
    if (recipeChanges[recipe.id]) Object.assign(recipe, versionFor(recipe, household));
  }
}

function addRecipe(record) {
  const recipe = { ...record, ...readRecord(record), record };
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
      ingredients: saved.ingredients.filter((item) => isFood(item.food)),
      steps: saved.steps.length ? saved.steps : ['Cook it the way you always do.'],
      source: { servings: saved.servings },
      family: true,
      deleted: saved.deleted,
    });
  }
}

/** Goes with a dinner, and is never one by itself. */
export const isSideDish = ({ category }) => ['side', 'sauce', 'dessert'].includes(category);
export const isMainDish = (recipe) => !isSideDish(recipe) && recipe.category !== 'breakfast';
export const usesFood = (recipe, food) => recipe.ingredients.some((item) => item.food === food);
export const amountOf = (recipe, food) =>
  recipe.ingredients.reduce((sum, item) => sum + (item.food === food ? item.amount || 0 : 0), 0);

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
