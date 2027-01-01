/**
 * Follows food through the week. Whole packs are bought, what is left of a pack carries over
 * to later meals, and food past its date is not used.
 */
import { addDays, byUseBy, daysLeft, today, weekAhead } from '../lib/dates.js';
import { round2 } from '../lib/text.js';
import { store } from '../state/store.js';
import { amountOf, foods, recipeById } from './catalog.js';
import { MEALS, cookedEntry, sidesFor } from './schedule.js';

const EPSILON = 1e-6;
/** Using food this close to its date counts as saving it from the bin. */
const RESCUE_DAYS = 6;
/** Food this close to its date is pointed out. */
export const USE_SOON_DAYS = 3;

/**
 * @typedef {object} Usage What cooking one recipe takes
 * @property {number} cost Price of the packs to buy
 * @property {string[]} missing Foods to buy
 * @property {Record<string, number>} topUps Amount still needed of foods that are partly at home
 * @property {number} rescued Value of the food used that was close to its date
 */

/** @typedef {{ food: string, packs: number, cost: number, recipeIds: string[] }} Purchase */

export const stockFromPantry = () =>
  store.kitchen.pantry.map((item) => ({ ...item, isFromPantry: true }));

/**
 * Takes a recipe's ingredients out of `stock`, buying what is missing.
 *
 * @param {(import('../types.js').PantryItem & { isFromPantry?: boolean })[]} stock Changed in place
 * @param {Map<string, Purchase>} [purchases] Collects what is bought
 * @returns {Usage}
 */
export function consume(stock, recipe, date, purchases) {
  const usage = { cost: 0, missing: [], topUps: {}, rescued: 0 };

  for (const { food, amount } of recipe.ingredients) {
    const { staple, price, packSize, shelfLife } = foods[food];
    if (staple || !amount) continue;
    let needed = amount;
    let fromPantry = 0;

    const usable = stock
      .filter(
        (item) =>
          item.food === food && item.quantity > EPSILON && (!item.useBy || item.useBy >= date),
      )
      .sort(byUseBy);
    for (const item of usable) {
      if (needed <= EPSILON) break;
      const taken = Math.min(needed, item.quantity);
      item.quantity -= taken;
      needed -= taken;
      if (!item.isFromPantry) continue;
      fromPantry += taken;
      if (item.useBy && daysLeft(item.useBy) <= RESCUE_DAYS) {
        usage.rescued += (taken * price) / packSize;
      }
    }

    if (needed > EPSILON) {
      const packs = Math.ceil(needed / packSize - EPSILON);
      usage.cost += packs * price;
      usage.missing.push(food);
      if (fromPantry > EPSILON) usage.topUps[food] = needed;
      stock.push({
        food,
        quantity: packs * packSize - needed,
        useBy: shelfLife ? addDays(date, shelfLife) : null,
      });
      if (purchases) {
        const purchase = purchases.get(food) ?? { food, packs: 0, cost: 0, recipeIds: [] };
        purchase.packs += packs;
        purchase.cost += packs * price;
        purchase.recipeIds.push(recipe.id);
        purchases.set(food, purchase);
      }
    } else {
      purchases?.get(food)?.recipeIds.push(recipe.id);
    }
  }
  return usage;
}

/** What one recipe would take from the pantry as it is now. */
export function assess(recipe, date = today()) {
  const expiring = store.kitchen.pantry.filter(({ food, useBy }) => {
    const days = daysLeft(useBy);
    return days >= 0 && days <= USE_SOON_DAYS && !foods[food].staple && amountOf(recipe, food);
  });
  return {
    ...consume(stockFromPantry(), recipe, date),
    expiring: [...new Set(expiring.map(({ food }) => food))],
  };
}

const usageKey = (date, slot) => `${date}/${slot}`;

/** Runs the whole week: the shopping list, its cost, and the usage of each meal. */
export function planShopping(dinners = store.kitchen.meals.dinner) {
  const stock = stockFromPantry();
  const purchases = new Map();
  const usages = new Map();
  let cost = 0;
  let rescued = 0;

  const cook = (recipe, date, slot) => {
    const usage = consume(stock, recipe, date, purchases);
    usages.set(usageKey(date, slot), usage);
    cost += usage.cost;
    rescued += usage.rescued;
  };

  const plan = { ...store.kitchen.meals, dinner: dinners };
  for (const date of weekAhead()) {
    for (const meal of MEALS) {
      const recipe = recipeById(plan[meal][date]);
      if (recipe && !cookedEntry(date, meal)) cook(recipe, date, meal);
    }
    for (const side of sidesFor(date)) cook(side, date, side.id);
  }
  return {
    /** @type {Purchase[]} */
    purchases: [...purchases.values()],
    cost: round2(cost),
    rescued: round2(rescued),
    /** @returns {Usage | undefined} `slot` is a meal, or the recipe id of a side */
    usageFor: (date, slot) => usages.get(usageKey(date, slot)),
  };
}
