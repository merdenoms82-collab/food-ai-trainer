/** Chooses meals that fit the pantry, the budget and the household. */
import { today, weekAhead } from '../lib/dates.js';
import { store } from '../state/store.js';
import { foods, recipeById } from './catalog.js';
import {
  DAY_MEALS,
  MEALS,
  OPEN,
  conflictingMeals,
  cookedEntry,
  isPlannedAsOtherMeal,
  openDays,
  plannedRecipe,
  recipesFor,
  sidesFor,
} from './schedule.js';
import { assess, consume, planShopping, stockFromPantry } from './shopping.js';

/* Time */

const DINNER_BY_HOUR = 20;
const SHORTEST_EVENING = 60;
const PREPPED_MINUTES = 45;
const LONGEST_SAME_DAY_MEAL = 90;

/** Minutes of marinating, chilling or slow cooking, read from "4 to 8 hours to marinate". */
function waitMinutes({ wait }) {
  if (!wait) return 0;
  if (/night/.test(wait)) return 12 * 60;
  if (/few hours/.test(wait)) return 3 * 60;
  const [, count, unit] = wait.match(/(\d+)(?: to \d+)? (hour|minute)/) ?? [];
  return count ? count * (unit === 'hour' ? 60 : 1) : 0;
}

/** True when prep day already took care of the waiting. */
const isPrepped = ({ id }) =>
  Object.values(store.kitchen.prep.done).some(
    (task) =>
      task.recipeIds.includes(id) &&
      task.preparedOn <= today() &&
      task.goodUntil >= today() &&
      /^whole|Marinate|marinade/.test(task.key) &&
      (!task.reminder || task.reminder.done),
  );

export const minutesUntilReady = (recipe) =>
  isPrepped(recipe)
    ? Math.min(PREPPED_MINUTES, recipe.minutes)
    : recipe.minutes + waitMinutes(recipe);

/** Whether dinner can be on the table by 8 PM, or within the hour when it is later than that. */
export function fitsTonight(recipe) {
  const now = new Date();
  const minutesLeft = DINNER_BY_HOUR * 60 - now.getHours() * 60 - now.getMinutes();
  return minutesUntilReady(recipe) <= Math.max(SHORTEST_EVENING, minutesLeft);
}

export const fitsSameDay = (recipe) => minutesUntilReady(recipe) <= LONGEST_SAME_DAY_MEAL;
export const isQuick = ({ minutes, wait }) => minutes <= 30 && !wait;

/* Scores. The weights are tuned by hand: a dollar is worth about one point. */

const isFavorite = ({ id }) => Boolean(store.kitchen.favorites[id]);
const isTrusted = ({ source, family }) => Boolean(source.rating || family);

/**
 * @param {'best'|'use'|'none'|'save'} mode
 * @param {number} [costWeight] How much the price of groceries counts against a recipe
 */
export function score(recipe, usage, mode = 'best', costWeight = 1) {
  const { homeCost } = recipe;
  switch (mode) {
    case 'use':
      return usage.rescued * 8 - usage.cost * 0.4;
    case 'none':
      return -homeCost - usage.missing.length * 30;
    case 'save':
      return -homeCost * 10 - usage.cost * 0.1;
    default:
      return (
        (isFavorite(recipe) ? 4 : 0) +
        (isTrusted(recipe) ? 4 : 0) +
        usage.rescued * 2.6 -
        homeCost * 0.7 -
        usage.cost * costWeight
      );
  }
}

/** Breakfast and lunch should be quick, so every minute past fifteen counts against a dish. */
export const slownessPenalty = ({ minutes, wait }) =>
  Math.max(0, minutes + (wait ? 20 : 0) - 15) * 0.35;

const SANDWICH =
  /sandwich|burger|slider|panini|wrap|cheesesteak|dogs\b|gyro|pita|melt|grilled cheese/i;
const mainMeat = (recipe) =>
  recipe.ingredients.find(({ food }) => foods[food].aisle === 'Meat')?.food ?? '';

const NEIGHBORS = 3;
/** Reorders ranked dishes so that the same meat does not fill a screen. The best one stays first. */
export function mixMeats(ranked) {
  const waiting = [...ranked];
  const mixed = [];
  while (waiting.length) {
    const nearby = mixed.slice(-NEIGHBORS).map(({ recipe }) => mainMeat(recipe));
    const index = waiting.findIndex(({ recipe }) => !nearby.includes(mainMeat(recipe)));
    mixed.push(...waiting.splice(Math.max(index, 0), 1));
  }
  return mixed;
}

const countWhere = (list, test) => list.filter(test).length;

/** Keeps a week varied: not the same meat or cuisine twice running, and not all sandwiches. */
function repetitionPenalty(recipe, earlier) {
  const meat = mainMeat(recipe);
  const previous = earlier.at(-1);
  return (
    (previous && mainMeat(previous) === meat ? 9 : 0) +
    5 * countWhere(earlier, (other) => mainMeat(other) && mainMeat(other) === meat) +
    3 * countWhere(earlier, (other) => other.category === recipe.category) +
    (recipe.lightMeal ? 25 : 0) +
    (SANDWICH.test(recipe.name) ? 12 * countWhere(earlier, ({ name }) => SANDWICH.test(name)) : 0)
  );
}

/** The best recipe by score, or undefined when there are none. */
function bestOf(candidates, scoreOf) {
  let best;
  let bestScore = -Infinity;
  for (const candidate of candidates) {
    const candidateScore = scoreOf(candidate);
    if (candidateScore > bestScore) {
      best = candidate;
      bestScore = candidateScore;
    }
  }
  return best;
}

export const rank = (candidates, scoreOf) =>
  candidates
    .map((recipe) => ({ recipe, score: scoreOf(recipe) }))
    .sort((a, b) => b.score - a.score)
    .map(({ recipe }) => recipe);

const copyOf = (stock) => stock.map((item) => ({ ...item }));

/* Dinners */

const RECENT_MEALS = 6;

function planDinnersOnce(kept, costWeight) {
  const plan = { ...kept };
  const stock = stockFromPantry();
  const planned = [];
  const used = new Set([
    ...store.kitchen.cooked.slice(-RECENT_MEALS).map(({ recipeId }) => recipeId),
    ...Object.values(kept),
  ]);

  for (const date of weekAhead()) {
    for (const meal of DAY_MEALS) {
      const recipe = plannedRecipe(date, meal);
      if (recipe && !cookedEntry(date, meal)) consume(stock, recipe, date);
    }
    for (const side of sidesFor(date)) consume(stock, side, date);

    if (cookedEntry(date, 'dinner')) {
      delete plan[date];
      continue;
    }
    if (!plan[date]) {
      const candidates = store.dinners.filter(
        (recipe) => !used.has(recipe.id) && (date !== today() || fitsTonight(recipe)),
      );
      const choice = bestOf(
        candidates,
        (recipe) =>
          score(recipe, consume(copyOf(stock), recipe, date), 'best', costWeight) -
          repetitionPenalty(recipe, planned),
      );
      plan[date] = choice?.id ?? OPEN;
      used.add(plan[date]);
    }
    const recipe = recipeById(plan[date]);
    if (recipe) {
      consume(stock, recipe, date);
      planned.push(recipe);
    }
  }
  return plan;
}

/** From spending freely to buying as little as possible. */
const COST_WEIGHTS = [-0.35, -0.1, 0.1, 0.35, 0.6, 0.9, 1.4, 2.2, 3.5, 6, 10];

/**
 * Plans a dinner for every night not in `kept`. Takes the best plan that fits the budget, or
 * the cheapest one when none does.
 */
export function planDinners(kept = {}) {
  let cheapest;
  for (const costWeight of COST_WEIGHTS) {
    const plan = planDinnersOnce(kept, costWeight);
    const { cost } = planShopping(plan);
    if (cost <= store.kitchen.budget) return plan;
    if (!cheapest || cost < cheapest.cost) cheapest = { plan, cost };
  }
  return cheapest.plan;
}

/** Fills empty nights and leaves the rest alone. */
export function fillDinners() {
  const { meals } = store.kitchen;
  const kept = Object.fromEntries(
    weekAhead()
      .filter((date) => meals.dinner[date])
      .map((date) => [date, meals.dinner[date]]),
  );
  meals.dinner = planDinners(kept);
}

/** Swaps tonight's dinner for the next best one that has not been passed over. */
export function pickAnotherDinner() {
  const { kitchen } = store;
  const { dinner } = kitchen.meals;
  const tonight = today();
  const current = dinner[tonight];
  kitchen.passedOver.push(current);

  const laterThisWeek = weekAhead()
    .slice(1)
    .map((date) => dinner[date]);
  let options = store.dinners
    .filter(({ id }) => id !== current && !laterThisWeek.includes(id))
    .map((recipe) => ({ recipe, usage: assess(recipe) }));
  const narrow = (test) => {
    const fitting = options.filter(test);
    if (fitting.length) options = fitting;
    return fitting.length > 0;
  };

  narrow(({ recipe }) => fitsTonight(recipe));
  if (!options.length) {
    if (!store.available.includes(recipeById(current))) dinner[tonight] = OPEN;
    return;
  }
  // "Nothing to buy" means just that, unless the kitchen does not cover any dinner.
  const needsNothing = kitchen.pickMode === 'none';
  if (needsNothing) narrow(({ usage }) => !usage.missing.length);
  if (!narrow(({ recipe }) => !kitchen.passedOver.includes(recipe.id))) {
    kitchen.passedOver = [current];
  }

  dinner[tonight] = bestOf(options, ({ recipe, usage }) =>
    needsNothing
      ? -recipe.homeCost - usage.missing.length * 10_000 - usage.cost * 100
      : score(recipe, usage, kitchen.pickMode),
  ).recipe.id;
}

/* Breakfasts and lunches */

const MOST_REPEATS = 2;
const REPEAT_PENALTY = 7;

/**
 * Fills the open days of a meal. The same dish may come back once, since the food bought for
 * it is then already there.
 *
 * @returns {number} How many were added
 */
export function fillMeal(meal) {
  const stock = stockFromPantry();
  const timesPlanned = {};
  const daysToFill = openDays(meal);

  for (const date of weekAhead()) {
    for (const current of MEALS) {
      if (cookedEntry(date, current)) continue;
      let recipe = plannedRecipe(date, current);
      if (current === meal && !recipe && daysToFill.includes(date)) {
        const candidates = recipesFor(meal).filter(
          (option) =>
            (timesPlanned[option.id] || 0) < MOST_REPEATS &&
            !isPlannedAsOtherMeal(option.id, meal) &&
            (date !== today() || fitsSameDay(option)),
        );
        recipe = bestOf(
          candidates,
          (option) =>
            score(option, consume(copyOf(stock), option, date)) -
            slownessPenalty(option) -
            (timesPlanned[option.id] || 0) * REPEAT_PENALTY,
        );
        if (recipe) store.kitchen.meals[meal][date] = recipe.id;
      }
      if (current === 'dinner') for (const side of sidesFor(date)) consume(stock, side, date);
      if (!recipe) continue;
      consume(stock, recipe, date);
      if (current === meal) timesPlanned[recipe.id] = (timesPlanned[recipe.id] || 0) + 1;
    }
  }
  return daysToFill.filter((date) => plannedRecipe(date, meal)).length;
}

/** The dishes offered when a dinner is changed by hand. */
export function dinnerSuggestions(date, count) {
  const planned = Object.values(store.kitchen.meals.dinner);
  const candidates = store.dinners.filter(
    (recipe) => !planned.includes(recipe.id) && (date !== today() || fitsTonight(recipe)),
  );
  return rank(candidates, (recipe) => score(recipe, assess(recipe, date))).slice(0, count);
}

export function mealSuggestions(date, meal, count) {
  const current = store.kitchen.meals[meal][date];
  const planned = Object.values(store.kitchen.meals[meal]);
  const candidates = recipesFor(meal).filter(
    (recipe) =>
      recipe.id !== current &&
      !isPlannedAsOtherMeal(recipe.id, meal) &&
      (date !== today() || fitsSameDay(recipe)),
  );
  return rank(
    candidates,
    (recipe) =>
      score(recipe, assess(recipe, date)) -
      slownessPenalty(recipe) -
      countWhere(planned, (id) => id === recipe.id) * REPEAT_PENALTY,
  ).slice(0, count);
}

export function sideSuggestions(date, count) {
  const current = store.kitchen.sides[date] ?? [];
  const candidates = store.available.filter(
    ({ id, category }) => category === 'side' && !current.includes(id),
  );
  return rank(
    candidates,
    (recipe) => score(recipe, assess(recipe, date)) - slownessPenalty(recipe),
  ).slice(0, count);
}

/**
 * Replaces planned meals that hold something the household leaves out.
 *
 * @returns {number} How many were replaced
 */
export function replaceConflictingMeals() {
  const { meals, sides, picked } = store.kitchen;
  const conflicts = conflictingMeals();
  for (const { date, meal, recipe, isSide } of conflicts) {
    if (isSide) {
      sides[date] = sides[date].filter((id) => id !== recipe.id);
    } else {
      delete meals[meal][date];
      if (meal === 'dinner') delete picked[date];
    }
  }
  fillDinners();
  for (const meal of DAY_MEALS) {
    const affected = conflicts.filter((entry) => entry.meal === meal).map(({ date }) => date);
    if (!affected.length) continue;
    const meantToBeOpen = openDays(meal).filter((date) => !affected.includes(date));
    fillMeal(meal);
    for (const date of meantToBeOpen) delete meals[meal][date];
  }
  return conflicts.length;
}
