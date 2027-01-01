/** What is planned, and what has been cooked. */
import { addDays, today, weekAhead } from '../lib/dates.js';
import { listWords, countOf } from '../lib/text.js';
import { household, store } from '../state/store.js';
import { conflictsWith } from './allergens.js';
import { recipeById, recipes } from './catalog.js';
import { leftoverDinners } from './scaling.js';

/** In the order they are eaten, which is the order food is used up. */
export const MEALS = ['breakfast', 'lunch', 'dinner'];
export const DAY_MEALS = ['breakfast', 'lunch'];
const MEAL_PLURALS = { breakfast: 'breakfasts', lunch: 'lunches', dinner: 'dinners' };
export const mealCount = (count, meal) => countOf(count, meal, MEAL_PLURALS[meal]);
export const mealPlural = (meal) => MEAL_PLURALS[meal];

/** Dinner plans that are not a recipe. */
export const OPEN = 'open';
export const EATING_OUT = 'out';
const LEFTOVERS_PREFIX = 'L:';
export const LEFTOVER_DAYS = 3;

export const leftoversOf = (recipeId) => LEFTOVERS_PREFIX + recipeId;
/** The recipe a night of leftovers comes from. */
export const leftoverRecipe = (planned) =>
  planned?.startsWith(LEFTOVERS_PREFIX)
    ? recipeById(planned.slice(LEFTOVERS_PREFIX.length))
    : undefined;

export const plannedId = (date, meal) => store.kitchen.meals[meal][date];
export const plannedRecipe = (date, meal) => recipeById(plannedId(date, meal));
export const cookedEntry = (date, meal) =>
  store.kitchen.cooked.find((entry) => entry.date === date && entry.meal === meal);

export const isEatingOut = (date) => plannedId(date, 'dinner') === EATING_OUT;
export const isHandPicked = (date) =>
  store.kitchen.picked[date] === store.kitchen.meals.dinner[date];

/** Days this week on which a meal has not been cooked yet. */
export const uncookedDays = (meal) => weekAhead().filter((date) => !cookedEntry(date, meal));

const LATEST_HOUR = { breakfast: 11, lunch: 15 };
export const isTooLateFor = (meal) => new Date().getHours() >= LATEST_HOUR[meal];

/** Days that could still get a breakfast or lunch. */
export const openDays = (meal) =>
  uncookedDays(meal).filter(
    (date) => !plannedRecipe(date, meal) && (date !== today() || !isTooLateFor(meal)),
  );

/** Sides and sauces still to be made with a dinner. */
export function sidesFor(date) {
  if (cookedEntry(date, 'dinner') || isEatingOut(date)) return [];
  const cookedAlone = (id) =>
    store.kitchen.cooked.some((entry) => entry.date === date && entry.recipeId === id);
  return (store.kitchen.sides[date] ?? [])
    .filter((id) => recipeById(id) && !cookedAlone(id))
    .map(recipeById);
}

/** @typedef {{ date: string, meal: import('../types.js').Meal, recipe: import('../types.js').Recipe, isSide?: boolean }} PlannedMeal */

const planWith = (findRecipe) =>
  weekAhead().flatMap((date) => [
    ...MEALS.filter((meal) => !cookedEntry(date, meal))
      .map((meal) => ({ date, meal, recipe: findRecipe(date, meal) }))
      .filter(({ recipe }) => recipe),
    ...sidesFor(date).map((recipe) => ({ date, meal: 'dinner', recipe, isSide: true })),
  ]);

/** Every meal still to be cooked this week. @returns {PlannedMeal[]} */
export const upcomingMeals = () => planWith(plannedRecipe);

/** "2 breakfasts and 7 dinners" */
export function describeMeals(planned) {
  const counts = MEALS.map((meal) => [
    planned.filter((entry) => entry.meal === meal && !entry.isSide).length,
    meal,
  ]);
  return listWords(
    counts.filter(([count]) => count).map(([count, meal]) => mealCount(count, meal)),
  );
}

export const plansMoreThanDinners = () => upcomingMeals().some(({ meal }) => meal !== 'dinner');

export const conflictsAtHome = (recipe) => conflictsWith(recipe, household());
export const hasConflict = (recipe) => {
  const { certain, possible } = conflictsAtHome(recipe);
  return certain.length + possible.length > 0;
};

/** Planned meals that hold something the household leaves out. They stay until replaced. */
export const conflictingMeals = () =>
  planWith(
    (date, meal) =>
      plannedRecipe(date, meal) ??
      (meal === 'dinner' ? leftoverRecipe(plannedId(date, meal)) : undefined),
  ).filter(({ recipe }) => hasConflict(recipe));

export const isPlannedAsOtherMeal = (recipeId, meal) =>
  weekAhead().some((date) =>
    MEALS.some((other) => other !== meal && plannedId(date, other) === recipeId),
  );

/** Recipes offered for a meal. */
export const recipesFor = (meal) => {
  if (meal === 'dinner') return store.dinners;
  if (meal === 'breakfast')
    return store.available.filter(({ category }) => category === 'breakfast');
  return store.available.filter(
    ({ category, goodForLunch }) => category === 'lunch' || goodForLunch,
  );
};

/* Leftovers */

const daysAround = (date, direction) =>
  Array.from({ length: LEFTOVER_DAYS }, (_, i) => addDays(date, direction * (i + 1)));

/** The night leftovers were cooked, if that is recent enough. */
export const leftoversCookedOn = (date, recipeId) =>
  daysAround(date, -1).find((earlier) => {
    const entry = cookedEntry(earlier, 'dinner');
    return entry
      ? entry.recipeId === recipeId && !entry.leftovers
      : plannedId(earlier, 'dinner') === recipeId && earlier >= today();
  });

const leftoverNights = (date, recipeId) =>
  daysAround(date, 1).filter((later) => {
    const isLeftovers =
      plannedId(later, 'dinner') === leftoversOf(recipeId) ||
      store.kitchen.cooked.some(
        (entry) => entry.date === later && entry.leftovers && entry.recipeId === recipeId,
      );
    return isLeftovers && leftoversCookedOn(later, recipeId) === date;
  });

/** Opens up nights whose leftovers will not exist, because the dinner before them changed. */
export function removeOrphanedLeftovers() {
  const { dinner } = store.kitchen.meals;
  for (const date of uncookedDays('dinner')) {
    const recipe = leftoverRecipe(dinner[date]);
    if (!recipe) continue;
    const source = leftoversCookedOn(date, recipe.id);
    const isCovered =
      source && leftoverNights(source, recipe.id).indexOf(date) < leftoverDinners(recipe);
    if (!isCovered) dinner[date] = OPEN;
  }
}

/** The best night to eat the rest of a dinner: an open one, then one not picked by hand. */
export function nightForLeftovers(date, recipeId) {
  if (leftoverNights(date, recipeId).length >= leftoverDinners(recipeById(recipeId))) {
    return undefined;
  }
  const week = weekAhead();
  const nights = daysAround(date, 1).filter(
    (later) =>
      week.includes(later) &&
      !cookedEntry(later, 'dinner') &&
      !leftoverRecipe(plannedId(later, 'dinner')) &&
      !isEatingOut(later),
  );
  return (
    nights.find((night) => plannedId(night, 'dinner') === OPEN) ??
    nights.find((night) => !isHandPicked(night)) ??
    nights[0]
  );
}

/* Changing the plan */

export function pickDinner(date, recipeId) {
  store.kitchen.meals.dinner[date] = recipeId;
  store.kitchen.picked[date] = recipeId;
}

export function clearDinner(date) {
  store.kitchen.meals.dinner[date] = OPEN;
  delete store.kitchen.picked[date];
}

/** @returns {boolean} Whether the side is now on the plan */
export function toggleSide(date, recipeId) {
  const { sides } = store.kitchen;
  const current = sides[date] ?? [];
  const isAdded = !current.includes(recipeId);
  sides[date] = isAdded ? [...current, recipeId] : current.filter((id) => id !== recipeId);
  if (isAdded && isEatingOut(date)) store.kitchen.meals.dinner[date] = OPEN;
  return isAdded;
}

/** Hides a family recipe. Meals already cooked from it keep their place in the nest. */
export function deleteFamilyRecipe(recipeId) {
  const { familyRecipes, meals, sides, favorites } = store.kitchen;
  const recipe = familyRecipes.find(({ id }) => id === recipeId);
  recipe.deleted = true;
  for (const [date, planned] of Object.entries(meals.dinner)) {
    if (planned === recipeId || planned === leftoversOf(recipeId)) meals.dinner[date] = OPEN;
  }
  for (const meal of DAY_MEALS) {
    for (const [date, planned] of Object.entries(meals[meal])) {
      if (planned === recipeId) delete meals[meal][date];
    }
  }
  for (const date of Object.keys(sides)) sides[date] = sides[date].filter((id) => id !== recipeId);
  delete favorites[recipeId];
  if (store.kitchen.lastDinner?.recipeId === recipeId) store.kitchen.lastDinner = null;
  return recipe;
}

export const hiddenRecipeCount = () => recipes.length - store.available.length;
