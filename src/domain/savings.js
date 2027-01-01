/**
 * What eating in has kept. Only dinners that replaced takeout count, at the price the
 * household gives, because most home cooking replaces other home cooking.
 */
import { addDays, parseDay } from '../lib/dates.js';
import { store } from '../state/store.js';

const weekStart = (date) => addDays(date, -parseDay(date).getDay());

/** Dollars kept when a recipe is eaten instead of takeout. */
export const savingsOf = (recipe) =>
  Math.max(
    0,
    Math.round(store.kitchen.takeout.price * recipe.servingsEaten) - Math.round(recipe.homeCost),
  );

/** The cooked dinners that count as skipped takeout: the first ones in each week. */
export function countedDinners() {
  const { cooked, takeout } = store.kitchen;
  const perWeek = {};
  return new Set(
    cooked
      .filter(({ meal }) => meal === 'dinner')
      .sort((a, b) => a.date.localeCompare(b.date))
      .filter(({ date }) => {
        const week = weekStart(date);
        perWeek[week] = (perWeek[week] ?? 0) + 1;
        return perWeek[week] <= takeout.nights;
      }),
  );
}

export const totalSaved = () =>
  [...countedDinners()].reduce((sum, { saved }) => sum + Math.max(0, saved), 0);
