/** Logging meals that were cooked without cook mode. */
import { isSideDish, recipeById } from '../../domain/catalog.js';
import { logMeal } from '../../domain/pantry.js';
import { fillDinners } from '../../domain/planner.js';
import { MEALS, cookedEntry } from '../../domain/schedule.js';
import { daysFromToday, today } from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { capitalize, listWords, peopleCount } from '../../lib/text.js';
import { markUndo, store } from '../../state/store.js';
import { on } from '../events.js';
import { refresh } from '../screen.js';
import { closeSheet, openSheet } from '../sheet.js';
import { toast } from '../toast.js';

function dayChoices(recipe, date, title) {
  const meals = isSideDish(recipe) ? ['extra'] : MEALS.filter((meal) => !cookedEntry(date, meal));
  if (!meals.length) return '';
  return html`
    <div class="stack stack--tight">
      <h3>${title}</h3>
      <div class="chips chips--wrap">${meals.map(
        (meal) =>
          html`<button class="chip" data-click="log-meal" data-recipe="${recipe.id}" data-date="${date}" data-meal="${meal}">${
            meal === 'extra' ? 'With a meal' : capitalize(meal)
          }</button>`,
      )}</div>
    </div>
  `;
}

const logMealSheet = (recipe) => html`
  <h2>When did you have it?</h2>
  <p class="muted">
    ${recipe.name}, for ${peopleCount(recipe.servingsEaten)}. What it uses comes off your pantry.
  </p>
  ${dayChoices(recipe, today(), 'Today')}
  ${dayChoices(recipe, daysFromToday(-1), 'Yesterday')}
`;

function log(recipeId, date, meal, options) {
  const recipe = recipeById(recipeId);
  markUndo();
  const sides = logMeal(recipe, date, meal);
  fillDinners();
  closeSheet();
  refresh(options);
  const names = listWords([recipe, ...sides].map(({ name }) => name));
  toast(`${names}: off the pantry, in the nest`, { canUndo: true });
}

on('click', {
  'open-log-meal': ({ recipe }) => openSheet(logMealSheet(recipeById(recipe))),
  'log-meal': ({ recipe, date, meal }) => log(recipe, date, meal),
  'log-dinner': ({ recipe }) => log(recipe, today(), 'dinner', { toTop: true }),
  'confirm-last-dinner'() {
    const { recipeId, date } = store.kitchen.lastDinner;
    log(recipeId, date, 'dinner');
  },
  'confirm-missed'({ date }) {
    const missed = store.kitchen.missedDinners.find((entry) => entry.date === date);
    log(missed.recipeId, date, 'dinner');
  },
  'log-leftovers'({ recipe: id }) {
    const { kitchen } = store;
    const recipe = recipeById(id);
    markUndo();
    kitchen.cooked = kitchen.cooked.filter(
      ({ date, meal }) => date !== today() || meal !== 'dinner',
    );
    logMeal(recipe, today(), 'dinner', { leftovers: true });
    refresh({ toTop: true });
    toast('Leftovers are in the nest', { canUndo: true });
  },
});
