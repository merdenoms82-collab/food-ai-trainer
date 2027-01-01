import { byUseBy, today } from '../lib/dates.js';
import { round2 } from '../lib/text.js';
import { addToPantry, store } from '../state/store.js';
import { amountOf, foods, isSideDish, savingsOf } from './catalog.js';
import { MEALS, cookedEntry, isTooLateFor, plannedId, recipesFor, sidesFor } from './schedule.js';

const EPSILON = 1e-6;
const NEARLY_EMPTY = 0.01;

/** Food still within its date, soonest first. */
const usableItems = (food) =>
  store.kitchen.pantry
    .filter(
      (item) =>
        item.food === food && item.quantity > EPSILON && (!item.useBy || item.useBy >= today()),
    )
    .sort(byUseBy);

export const quantityAtHome = (food) =>
  round2(usableItems(food).reduce((sum, item) => sum + item.quantity, 0));
export const totalInPantry = (food) =>
  round2(
    store.kitchen.pantry.reduce((sum, item) => sum + (item.food === food ? item.quantity : 0), 0),
  );
export const hasExpired = (food) =>
  store.kitchen.pantry.some((item) => item.food === food && item.useBy && item.useBy < today());
export const quantityNeeded = (recipe, food) =>
  Math.ceil(amountOf(recipe, food) * 100 - EPSILON) / 100;

/** The step a plus or minus button moves by. */
export const stepFor = (food) => (foods[food].packSize >= 4 ? 1 : 0.5);

export function setQuantityAtHome(food, quantity) {
  const { kitchen } = store;
  const target = Math.max(0, round2(quantity));
  let change = round2(target - quantityAtHome(food));
  if (target === 0) {
    kitchen.pantry = kitchen.pantry.filter((item) => item.food !== food);
  } else if (change > 0) {
    const [first] = usableItems(food);
    if (first) first.quantity = round2(first.quantity + change);
    else addToPantry(food, change);
  } else {
    for (const item of usableItems(food)) {
      if (change >= 0) break;
      const taken = Math.min(item.quantity, -change);
      item.quantity = round2(item.quantity - taken);
      change = round2(change + taken);
    }
  }
  kitchen.pantry = kitchen.pantry.filter((item) => item.quantity > EPSILON);
  delete kitchen.checkedOff[food];
}

/** Takes a recipe's food off the pantry and returns exactly what was taken, so it can go back. */
function takeIngredients(recipe) {
  const { kitchen } = store;
  const taken = [];
  for (const { food, amount } of recipe.ingredients) {
    let needed = foods[food].staple ? 0 : amount;
    for (const item of kitchen.pantry.filter((other) => other.food === food).sort(byUseBy)) {
      const quantity = Math.min(needed, item.quantity);
      if (quantity > 0) taken.push({ food, quantity: round2(quantity), useBy: item.useBy });
      item.quantity = round2(item.quantity - quantity);
      needed -= quantity;
    }
  }
  kitchen.pantry = kitchen.pantry.filter((item) => item.quantity > NEARLY_EMPTY);
  return taken;
}

/**
 * Which of today's meals a recipe was: the one it was planned as, or else a guess from the
 * kind of dish and the time. A second one on the same day counts as an extra.
 *
 * @returns {import('../types.js').Meal | 'extra'}
 */
export function mealCookedNow(recipe) {
  const planned = MEALS.find(
    (meal) => plannedId(today(), meal) === recipe.id && !cookedEntry(today(), meal),
  );
  if (planned) return planned;
  if (isSideDish(recipe)) return 'extra';
  let meal = 'dinner';
  if (recipe.category === 'breakfast') meal = 'breakfast';
  else if (recipesFor('lunch').includes(recipe) && !isTooLateFor('lunch')) meal = 'lunch';
  return cookedEntry(today(), meal) ? 'extra' : meal;
}

/**
 * Logs a meal as eaten: its food leaves the pantry and its savings go in the nest. Sides
 * planned with a dinner are logged with it.
 *
 * @returns {import('../types.js').Recipe[]} The sides that were logged
 */
export function logMeal(recipe, date, meal, { leftovers = false } = {}) {
  const { cooked, meals } = store.kitchen;
  const isDinner = meal === 'dinner';
  const sides = isDinner ? sidesFor(date) : [];
  const slot = meal !== 'extra' && cookedEntry(date, meal) ? 'extra' : meal;
  const used = leftovers ? [] : takeIngredients(recipe);

  if (slot === 'dinner' && !leftovers) {
    for (const [other, id] of Object.entries(meals.dinner)) {
      if (id === recipe.id && other !== date) delete meals.dinner[other];
    }
    meals.dinner[date] = recipe.id;
  } else if (slot !== 'extra' && slot !== 'dinner' && date === today()) {
    meals[slot][date] = recipe.id;
  }

  cooked.push({
    recipeId: recipe.id,
    date,
    meal: slot,
    saved: savingsOf(recipe),
    used,
    ...(leftovers ? { leftovers: true } : {}),
  });
  if (slot !== 'dinner') return [];
  for (const side of sides) {
    cooked.push({
      recipeId: side.id,
      date,
      meal: 'extra',
      saved: savingsOf(side),
      used: takeIngredients(side),
    });
  }
  return sides;
}

export const totalSaved = () => store.kitchen.cooked.reduce((sum, { saved }) => sum + saved, 0);
