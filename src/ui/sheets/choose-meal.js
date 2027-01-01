/** Choosing a dinner, breakfast, lunch or side for one day. */
import { recipeById } from '../../domain/catalog.js';
import { dinnerSuggestions, mealSuggestions, sideSuggestions } from '../../domain/planner.js';
import {
  EATING_OUT,
  mealPlural,
  pickDinner,
  plannedRecipe,
  toggleSide,
} from '../../domain/schedule.js';
import { mealDayLabel, nightLabel } from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { markUndo, store } from '../../state/store.js';
import { recipeCard } from '../components.js';
import { on } from '../events.js';
import { refresh } from '../screen.js';
import { closeSheet, openSheet } from '../sheet.js';
import { toast } from '../toast.js';

const SUGGESTIONS = 8;

const cards = (recipes, action, options) =>
  html`<div class="card-grid">${recipes.map((recipe) => recipeCard(recipe, action, options))}</div>`;

const dinnerChoices = (date) => html`
  <h2>${nightLabel(date)}: pick a dinner</h2>
  <p class="muted">Best fits for what you will have on hand.</p>
  ${cards(dinnerSuggestions(date, SUGGESTIONS), 'plan-meal', { date })}
  <div class="row row--wrap">
    <button class="button button--secondary" data-click="show-in-menu" data-date="${date}" data-meal="dinner">See the whole menu</button>
    <button class="button button--secondary" data-click="eat-out" data-date="${date}">Eat out instead</button>
  </div>
`;

function mealChoices(date, meal) {
  const suggestions = mealSuggestions(date, meal, SUGGESTIONS);
  return html`
    <h2>${mealDayLabel(date, meal)}: pick a ${meal}</h2>
    <p class="muted">${
      suggestions.length
        ? 'Quick ones that fit what you have come first.'
        : `No ${meal} in the book fits everything you leave out.`
    }</p>
    ${cards(suggestions, 'plan-meal', { date, meal })}
    <div class="row row--wrap">
      <button class="button button--secondary" data-click="show-in-menu" data-date="${date}" data-meal="${meal}">See all ${mealPlural(meal)}</button>
      ${
        plannedRecipe(date, meal) &&
        html`<button class="button button--secondary" data-click="remove-meal" data-date="${date}" data-meal="${meal}">Take it off the plan</button>`
      }
    </div>
  `;
}

function sideChoices(date) {
  const suggestions = sideSuggestions(date, SUGGESTIONS);
  return html`
    <h2>${nightLabel(date)}: add a side</h2>
    <p class="muted">${
      suggestions.length
        ? 'Best fits for what you have come first. Your dinner stays as it is.'
        : 'No side in the book fits everything you leave out.'
    }</p>
    ${cards(suggestions, 'plan-side', { date })}
    <button class="button button--secondary" data-click="show-sides-in-menu" data-date="${date}">See every side</button>
  `;
}

/** Applies a change to the plan, closes the sheet and says what happened. */
function change(apply, message) {
  markUndo();
  apply();
  closeSheet();
  refresh();
  toast(message, { canUndo: true });
}

on('click', {
  'choose-meal': ({ date, meal }) =>
    openSheet(meal === 'dinner' ? dinnerChoices(date) : mealChoices(date, meal)),
  'choose-side': ({ date }) => openSheet(sideChoices(date)),
  'plan-meal': ({ recipe, date, meal }) =>
    change(
      () => {
        if (meal === 'dinner') pickDinner(date, recipe);
        else store.kitchen.meals[meal][date] = recipe;
      },
      `${mealDayLabel(date, meal)}: ${recipeById(recipe).name}`,
    ),
  'plan-side': ({ recipe, date }) =>
    change(
      () => toggleSide(date, recipe),
      `${nightLabel(date)}: ${recipeById(recipe).name} goes with dinner`,
    ),
  'remove-meal': ({ date, meal }) =>
    change(
      () => delete store.kitchen.meals[meal][date],
      `${mealDayLabel(date, meal)}: ${meal} is off the plan`,
    ),
  'eat-out': ({ date }) =>
    change(
      () => {
        store.kitchen.meals.dinner[date] = EATING_OUT;
      },
      `${nightLabel(date)} is off the plan`,
    ),
});
